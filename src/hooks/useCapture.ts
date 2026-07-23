import { useCallback, useEffect, useRef, useState } from "react";
import { getHandLandmarker, detect } from "../lib/handLandmarker";
import { buildFrame, modeHandCount } from "../gesture/featureBuilder";
import { GESTURE_MAX_FRAMES_RECORDED } from "../gesture/constants";
import type { HandLandmarker } from "@mediapipe/tasks-vision";
import type { DetectedHand, Frame } from "../gesture/types";

export type EngineStatus = "loading" | "ready" | "error";

interface UseCapture {
  videoRef: React.RefObject<HTMLVideoElement>;
  canvasRef: React.RefObject<HTMLCanvasElement>;
  status: EngineStatus;
  error: string | null;
  /** Jumlah tangan terdeteksi live (0/1/2) — untuk badge. */
  liveHands: number;
  /** Mulai mengumpulkan frame ke buffer. */
  startRecording: () => void;
  /** Stop & kembalikan frame terkumpul. */
  stopRecording: () => Frame[];
  recording: boolean;
}

export function useCapture(): UseCapture {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [status, setStatus] = useState<EngineStatus>("loading");
  const [error, setError] = useState<string | null>(null);
  const [liveHands, setLiveHands] = useState(0);
  const [recording, setRecording] = useState(false);

  const landmarkerRef = useRef<HandLandmarker | null>(null);
  const rafRef = useRef<number>(0);
  const recordingRef = useRef(false);
  const bufferRef = useRef<Frame[]>([]);
  const startTsRef = useRef(0);
  const lastVideoTsRef = useRef(-1);

  // init kamera + model
  useEffect(() => {
    let cancelled = false;
    let stream: MediaStream | null = null;

    async function init() {
      // Kamera browser butuh secure context (HTTPS) atau localhost. Saat dibuka
      // via IP LAN HTTP (mis. dari HP), navigator.mediaDevices = undefined →
      // getUserMedia tak bisa dipanggil. Cek dulu agar pesannya jelas.
      if (!navigator.mediaDevices?.getUserMedia) {
        const insecure = !window.isSecureContext;
        setError(
          insecure
            ? "Kamera diblokir karena halaman tidak aman (bukan HTTPS). Buka lewat https:// atau localhost. Dari HP, jalankan dev server dengan HTTPS."
            : "Browser ini tidak mendukung akses kamera (getUserMedia).",
        );
        setStatus("error");
        return;
      }

      // 1) Kamera
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } },
          audio: false,
        });
        if (cancelled) return;
        const video = videoRef.current!;
        video.srcObject = stream;
        await video.play();
      } catch (e) {
        if (cancelled) return;
        const name = e instanceof DOMException ? e.name : "";
        const msg =
          name === "NotAllowedError" || name === "SecurityError"
            ? "Izin kamera ditolak. Aktifkan kamera di pengaturan browser lalu muat ulang."
            : name === "NotFoundError" || name === "OverconstrainedError"
              ? "Kamera depan tidak ditemukan di perangkat ini."
              : name === "NotReadableError"
                ? "Kamera sedang dipakai aplikasi lain. Tutup aplikasi itu lalu muat ulang."
                : `Gagal mengakses kamera: ${(e as Error).message}`;
        setError(msg);
        setStatus("error");
        return;
      }

      // 2) Model MediaPipe
      try {
        landmarkerRef.current = await getHandLandmarker();
        if (cancelled) return;
        setStatus("ready");
        loop();
      } catch (e) {
        if (cancelled) return;
        setError(`Gagal memuat model deteksi tangan: ${(e as Error).message}`);
        setStatus("error");
      }
    }

    function loop() {
      const video = videoRef.current;
      const lm = landmarkerRef.current;
      if (!video || !lm) {
        rafRef.current = requestAnimationFrame(loop);
        return;
      }
      // hanya proses frame video baru
      if (video.currentTime !== lastVideoTsRef.current && video.readyState >= 2) {
        lastVideoTsRef.current = video.currentTime;
        const tsMs = performance.now();
        let hands: DetectedHand[] = [];
        try {
          hands = detect(lm, video, tsMs);
        } catch {
          /* skip frame error */
        }
        drawSkeleton(hands);

        if (recordingRef.current) {
          const frame = buildFrame(hands, Math.round(tsMs - startTsRef.current));
          if (frame.hand1 || frame.hand2) {
            bufferRef.current.push(frame);
            if (bufferRef.current.length >= GESTURE_MAX_FRAMES_RECORDED) {
              recordingRef.current = false;
              setRecording(false);
            }
          }
          setLiveHands(modeHandCount(bufferRef.current));
        } else {
          setLiveHands(hands.length);
        }
      }
      rafRef.current = requestAnimationFrame(loop);
    }

    function drawSkeleton(hands: DetectedHand[]) {
      const canvas = canvasRef.current;
      const video = videoRef.current;
      if (!canvas || !video) return;
      const w = (canvas.width = video.videoWidth || 640);
      const h = (canvas.height = video.videoHeight || 480);
      const ctx = canvas.getContext("2d")!;
      ctx.clearRect(0, 0, w, h);
      // tampilan di-mirror via CSS (.stage video/canvas), koordinat normal 0..1
      const CONNECTIONS = [
        [0, 1], [1, 2], [2, 3], [3, 4],
        [0, 5], [5, 6], [6, 7], [7, 8],
        [5, 9], [9, 10], [10, 11], [11, 12],
        [9, 13], [13, 14], [14, 15], [15, 16],
        [13, 17], [17, 18], [18, 19], [19, 20], [0, 17],
      ];
      for (const hand of hands) {
        ctx.strokeStyle = "rgba(91,140,255,.85)";
        ctx.lineWidth = 3;
        for (const [a, b] of CONNECTIONS) {
          const pa = hand.landmarks[a];
          const pb = hand.landmarks[b];
          ctx.beginPath();
          ctx.moveTo(pa.x * w, pa.y * h);
          ctx.lineTo(pb.x * w, pb.y * h);
          ctx.stroke();
        }
        ctx.fillStyle = "#36c98b";
        for (const p of hand.landmarks) {
          ctx.beginPath();
          ctx.arc(p.x * w, p.y * h, 4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    init();
    return () => {
      cancelled = true;
      cancelAnimationFrame(rafRef.current);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const startRecording = useCallback(() => {
    bufferRef.current = [];
    startTsRef.current = performance.now();
    recordingRef.current = true;
    setRecording(true);
  }, []);

  const stopRecording = useCallback((): Frame[] => {
    recordingRef.current = false;
    setRecording(false);
    return bufferRef.current.slice();
  }, []);

  return {
    videoRef,
    canvasRef,
    status,
    error,
    liveHands,
    startRecording,
    stopRecording,
    recording,
  };
}
