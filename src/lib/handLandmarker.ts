// Wrapper @mediapipe/tasks-vision HandLandmarker.
// Config WAJIB sama dengan HandLandmarkerEngine APK (spec §2 baris 1-2).

import { FilesetResolver, HandLandmarker } from "@mediapipe/tasks-vision";
import {
  MIN_HAND_DETECTION_CONFIDENCE,
  MIN_HAND_PRESENCE_CONFIDENCE,
  MIN_TRACKING_CONFIDENCE,
  NUM_HANDS,
} from "../gesture/constants";
import type { DetectedHand, Handedness } from "../gesture/types";

export const MODEL_URL = import.meta.env.VITE_MODEL_URL || "./models/hand_landmarker.task";
// WASM runtime di-SELF-HOST (public/wasm/, disalin dari node_modules) agar tidak
// bergantung CDN jsdelivr — hilangkan ~11MB fetch lintas-jaringan yang sering jadi
// penyebab load lama/gagal di jaringan lambat. BASE_URL menghormati `base` Vite
// (deploy subfolder). Override via VITE_WASM_URL bila di-host di tempat lain.
const WASM_URL =
  import.meta.env.VITE_WASM_URL || `${import.meta.env.BASE_URL}wasm`;

let instance: HandLandmarker | null = null;

export async function getHandLandmarker(): Promise<HandLandmarker> {
  if (instance) return instance;
  const fileset = await FilesetResolver.forVisionTasks(WASM_URL);
  instance = await HandLandmarker.createFromOptions(fileset, {
    baseOptions: { modelAssetPath: MODEL_URL, delegate: "GPU" },
    runningMode: "VIDEO",
    numHands: NUM_HANDS,
    minHandDetectionConfidence: MIN_HAND_DETECTION_CONFIDENCE,
    minHandPresenceConfidence: MIN_HAND_PRESENCE_CONFIDENCE,
    minTrackingConfidence: MIN_TRACKING_CONFIDENCE,
  });
  return instance;
}

/**
 * Deteksi tangan dari satu frame video. Mengembalikan DetectedHand[] siap
 * buildFrame().
 *
 * CATATAN MIRRORING (spec §4.1): handedness MediaPipe mengasumsikan citra TIDAK
 * di-mirror. Front camera di browser biasanya ditampilkan ter-mirror via CSS,
 * tapi piksel yang dikirim ke model di sini = frame mentah (tidak di-flip),
 * jadi label LEFT/RIGHT mengikuti konvensi MediaPipe apa adanya. Ini yang
 * diuji-silang terhadap APK; jangan flip piksel di sini tanpa memvalidasi ulang.
 */
export function detect(
  landmarker: HandLandmarker,
  video: HTMLVideoElement,
  timestampMs: number,
): DetectedHand[] {
  const res = landmarker.detectForVideo(video, timestampMs);
  const out: DetectedHand[] = [];
  const n = res.landmarks?.length ?? 0;
  for (let i = 0; i < n; i++) {
    const lms = res.landmarks[i];
    const handednessCat = res.handednesses?.[i]?.[0];
    const label = (handednessCat?.categoryName?.toUpperCase() ?? "UNKNOWN") as Handedness;
    out.push({
      landmarks: lms.map((p) => ({ x: p.x, y: p.y, z: p.z })),
      handedness: label === "LEFT" || label === "RIGHT" ? label : "UNKNOWN",
      handednessScore: handednessCat?.score ?? 0,
      wristX: lms[0]?.x ?? 0,
    });
  }
  return out;
}
