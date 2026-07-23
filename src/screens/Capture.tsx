import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useApp } from "../state/AppContext";
import { useCapture } from "../hooks/useCapture";
import { usePreload } from "../lib/preload";
import GestureRef from "../components/GestureRef";
import { CATALOG } from "../gesture/catalog";
import { evaluate } from "../gesture/qualityGate";
import { makeSampleId } from "../gesture/exporter";
import {
  addSample,
  removeSample,
  saveDraft,
  loadDraft,
  latestDraft,
  completedCount,
  totalSamples,
} from "../state/sessionStore";
import { BISINDO_MIN_SAMPLES } from "../gesture/constants";
import type { Frame } from "../gesture/types";

// idle      : diam
// armed     : (AUTO) menunggu pose benar (badge hijau) untuk memicu rekam
// countdown : (MANUAL) hitung mundur 5 dtk sebelum rekam
// recording : merekam; berhenti sendiri saat durasi habis / 60 frame
// evaluating: quality gate
type Phase = "idle" | "armed" | "countdown" | "recording" | "evaluating";
type Mode = "auto" | "manual";

interface Toast {
  kind: "ok" | "retake";
  text: string;
  /** Saran perbaikan konkret (khusus retake) di baris kedua toast. */
  saran?: string;
}

const COUNTDOWN_SECONDS = 5; // jeda manual sebelum rekam
const ARM_HOLD_MS = 700; // pose hijau harus stabil selama ini (auto)
const REC_DUR_STATIC_MS = 1500; // durasi rekam huruf statis
const REC_DUR_DYNAMIC_MS = 2800; // durasi rekam huruf dinamis (J/R/Z)

// Petakan hasil quality-gate (qualityGate.ts) → saran perbaikan KONKRET, bukan
// sekadar melaporkan angka. evaluate() tak diubah; kita baca field terstruktur
// (bukan parsing string reason) agar tahan perubahan teks.
function retakeAdvice(
  q: import("../gesture/qualityGate").Quality,
  targetHands: number,
  gestureType: import("../gesture/types").GestureType,
): { judul: string; saran: string } {
  if (q.frameCount === 0) {
    return {
      judul: "Tidak terekam",
      saran: "Pastikan tangan di dalam bingkai & cahaya cukup terang.",
    };
  }
  const minFrames = gestureType === "DYNAMIC" ? 10 : 1;
  if (q.frameCount < minFrames) {
    return {
      judul: "Gerakan terlalu cepat",
      saran: "Perlambat — peragakan gerakannya sekitar 2–3 detik penuh.",
    };
  }
  if (q.handsDetectedMode !== targetHands) {
    return q.handsDetectedMode < targetHands
      ? {
          judul: `Terlihat ${q.handsDetectedMode} dari ${targetHands} tangan`,
          saran:
            targetHands === 2
              ? "Dekatkan KEDUA tangan ke kamera; jangan sampai satu keluar bingkai."
              : "Dekatkan tangan ke kamera agar terdeteksi jelas.",
        }
      : {
          judul: `Terdeteksi ${q.handsDetectedMode} tangan, target ${targetHands}`,
          saran: `Pastikan hanya ${targetHands} tangan di bingkai — singkirkan tangan lain / orang lain.`,
        };
  }
  // Sisanya: rasio tangan kedua hilang (khusus 2 tangan).
  return {
    judul: `Tangan kedua sering hilang (${Math.trunc(q.h2NullRatio * 100)}%)`,
    saran: "Jaga kedua tangan tetap terlihat — jangan saling menutupi / bertumpuk.",
  };
}

export default function Capture() {
  const nav = useNavigate();
  const { identity, profile, setProfile, samples, setSamples } = useApp();
  const {
    videoRef,
    canvasRef,
    status,
    error,
    liveHands,
    startRecording,
    stopRecording,
    recording,
  } = useCapture();

  const preload = usePreload();
  const [idx, setIdx] = useState(0);
  const [phase, setPhase] = useState<Phase>("idle");
  const [mode, setMode] = useState<Mode>("auto");
  const [count, setCount] = useState(COUNTDOWN_SECONDS);
  const [toast, setToast] = useState<Toast | null>(null);

  // Onboarding mode: kartu penjelas Auto/Manual muncul sekali per browser.
  const [showModeHelp, setShowModeHelp] = useState(
    () => localStorage.getItem("mv_mode_help_seen") !== "1",
  );
  // Sisa durasi rekam (ms) untuk ring/teks; -1 = tidak sedang merekam.
  const [recRemainMs, setRecRemainMs] = useState(-1);

  const railRef = useRef<HTMLDivElement | null>(null);
  const countTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const recTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const recRafRef = useRef<number | null>(null);
  const armHoldRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const phaseRef = useRef<Phase>("idle");
  phaseRef.current = phase;
  const modeRef = useRef<Mode>("auto");
  modeRef.current = mode;

  // Restore sesi dari draft bila profile hilang (refresh / "lanjutkan sesi").
  useEffect(() => {
    if (profile) return;
    const draft = latestDraft();
    if (draft) {
      setProfile(draft.profile);
      setSamples(draft.samples);
    } else {
      nav("/setup");
    }
  }, [profile, setProfile, setSamples, nav]);

  // Posisi huruf awal: huruf pertama yang belum lengkap.
  useEffect(() => {
    if (!profile) return;
    const d = loadDraft(profile.sessionId);
    if (d) {
      const first = CATALOG.findIndex(
        (c) => (d.samples[c.label]?.length ?? 0) < BISINDO_MIN_SAMPLES,
      );
      if (first >= 0) setIdx(first);
    }
    // hanya saat sessionId berubah
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile?.sessionId]);

  const entry = CATALOG[idx];
  const labelSamples = samples[entry.label] ?? [];
  const filled = labelSamples.length;
  const targetHands = entry.handCount;

  const badgeClass =
    liveHands === targetHands ? "" : liveHands === 0 ? "bad-c" : "warn-c";
  // Emoji dipisah (aria-hidden) agar screen-reader baca teks, bukan nama emoji.
  const badgeEmoji = liveHands === targetHands ? "👐" : liveHands === 0 ? "🚫" : "⚠️";
  const badgeText =
    liveHands === targetHands
      ? `${liveHands} tangan — pas`
      : liveHands === 0
        ? "Tangan tidak terlihat"
        : `${liveHands} tangan · target ${targetHands}`;

  const flashToast = useCallback((t: Toast) => {
    setToast(t);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    // Retake perlu waktu baca saran yang lebih panjang; sukses cukup sekilas.
    toastTimer.current = setTimeout(() => setToast(null), t.kind === "retake" ? 3200 : 1600);
  }, []);

  const finalize = useCallback(
    (frames: Frame[]) => {
      setRecRemainMs(-1);
      if (recRafRef.current) cancelAnimationFrame(recRafRef.current);
      recRafRef.current = null;
      setPhase("evaluating");
      const q = evaluate(frames, targetHands, entry.gestureType);
      let savedEnough = false;
      if (q.verdict === "OK" && identity) {
        const sample = {
          sampleId: makeSampleId(entry.label, identity.contributorId, filled + 1),
          frames,
        };
        const next = addSample(samples, entry.label, sample);
        setSamples(next);
        if (profile) saveDraft({ profile, samples: next, updatedAt: Date.now() });
        const n = next[entry.label]?.length ?? 0;
        savedEnough = n >= BISINDO_MIN_SAMPLES;
        flashToast({
          kind: "ok",
          text: `✓ Sampel tersimpan (${n}/${BISINDO_MIN_SAMPLES})`,
        });
      } else {
        const adv = retakeAdvice(q, targetHands, entry.gestureType);
        flashToast({ kind: "retake", text: adv.judul, saran: adv.saran });
      }
      // AUTO: lanjut sendiri menunggu pose berikutnya, kecuali huruf sudah cukup.
      // MANUAL: kembali diam, kontributor tap lagi untuk sampel berikutnya.
      setPhase(modeRef.current === "auto" && !savedEnough ? "armed" : "idle");
    },
    [
      targetHands,
      entry.gestureType,
      entry.label,
      identity,
      filled,
      samples,
      setSamples,
      profile,
      flashToast,
    ],
  );

  // Mulai merekam + jadwalkan stop otomatis (durasi tetap, tanpa perlu tap stop).
  const beginRecording = useCallback(() => {
    setPhase("recording");
    startRecording();
    const dur =
      entry.gestureType === "DYNAMIC" ? REC_DUR_DYNAMIC_MS : REC_DUR_STATIC_MS;
    // Hitung mundur sisa durasi agar kontributor tahu berapa lama menahan pose.
    const startedAt = performance.now();
    setRecRemainMs(dur);
    const tick = () => {
      const left = Math.max(0, dur - (performance.now() - startedAt));
      setRecRemainMs(left);
      if (left > 0 && phaseRef.current === "recording") {
        recRafRef.current = requestAnimationFrame(tick);
      }
    };
    recRafRef.current = requestAnimationFrame(tick);
    recTimer.current = setTimeout(() => {
      recTimer.current = null;
      if (phaseRef.current === "recording") finalize(stopRecording());
    }, dur);
  }, [entry.gestureType, startRecording, finalize, stopRecording]);

  // Cap 60 frame tercapai lebih dulu → hook men-stop recording; selesaikan.
  useEffect(() => {
    if (phaseRef.current === "recording" && !recording) {
      if (recTimer.current) clearTimeout(recTimer.current);
      recTimer.current = null;
      finalize(stopRecording());
    }
  }, [recording, finalize, stopRecording]);

  // AUTO trigger: saat armed & pose benar (badge hijau) stabil ~ARM_HOLD_MS → rekam.
  useEffect(() => {
    if (phase !== "armed") return;
    if (liveHands === targetHands) {
      if (!armHoldRef.current) {
        armHoldRef.current = setTimeout(() => {
          armHoldRef.current = null;
          if (phaseRef.current === "armed") beginRecording();
        }, ARM_HOLD_MS);
      }
    } else if (armHoldRef.current) {
      // pose rusak sebelum stabil → reset hitungan
      clearTimeout(armHoldRef.current);
      armHoldRef.current = null;
    }
  }, [phase, liveHands, targetHands, beginRecording]);

  // Hitung mundur manual (5 dtk) — beri waktu posisikan tangan, lalu rekam.
  const startCountdown = useCallback(() => {
    if (status !== "ready") return;
    setPhase("countdown");
    setCount(COUNTDOWN_SECONDS);
    countTimer.current = setInterval(() => {
      setCount((c) => {
        if (c <= 1) {
          if (countTimer.current) clearInterval(countTimer.current);
          countTimer.current = null;
          beginRecording();
          return 0;
        }
        return c - 1;
      });
    }, 1000);
  }, [status, beginRecording]);

  function clearTimers() {
    if (countTimer.current) clearInterval(countTimer.current);
    if (armHoldRef.current) clearTimeout(armHoldRef.current);
    if (recTimer.current) clearTimeout(recTimer.current);
    if (recRafRef.current) cancelAnimationFrame(recRafRef.current);
    countTimer.current = null;
    armHoldRef.current = null;
    recTimer.current = null;
    recRafRef.current = null;
    setRecRemainMs(-1);
  }

  // Tombol utama. AUTO: toggle aktif/jeda penungguan pose. MANUAL: mulai countdown.
  const onPrimary = useCallback(() => {
    if (status !== "ready") return;
    const p = phaseRef.current;
    if (modeRef.current === "auto") {
      if (p === "idle" || p === "evaluating") setPhase("armed");
      else {
        clearTimers();
        setPhase("idle"); // jeda dari armed/countdown
      }
    } else {
      // manual
      if (p === "idle" || p === "evaluating" || p === "armed") startCountdown();
      else {
        clearTimers();
        setPhase("idle");
      }
    }
  }, [status, startCountdown]);

  // SPASI = tekan tombol utama.
  useEffect(() => {
    function down(e: KeyboardEvent) {
      if (e.code === "Space" && !e.repeat) {
        e.preventDefault();
        onPrimary();
      }
    }
    window.addEventListener("keydown", down);
    return () => window.removeEventListener("keydown", down);
  }, [onPrimary]);

  // Ganti huruf saat sedang armed/countdown/recording → batalkan agar tak salah simpan.
  useEffect(() => {
    clearTimers();
    setPhase("idle");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idx]);

  // Geser huruf aktif ke tengah rail agar selalu terlihat (rail bisa di-scroll).
  useEffect(() => {
    const rail = railRef.current;
    if (!rail) return;
    const active = rail.children[idx] as HTMLElement | undefined;
    active?.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
  }, [idx]);

  useEffect(
    () => () => {
      clearTimers();
      if (toastTimer.current) clearTimeout(toastTimer.current);
    },
    [],
  );

  function deleteSample(i: number) {
    const next = removeSample(samples, entry.label, i);
    setSamples(next);
    if (profile) saveDraft({ profile, samples: next, updatedAt: Date.now() });
  }

  const doneLetters = completedCount(samples, BISINDO_MIN_SAMPLES);
  const total = totalSamples(samples);
  // Tombol hanya nonaktif saat kamera/model belum siap — TIDAK karena tangan
  // belum terdeteksi (badge tetap memandu posisi saat hitung mundur).
  const recordDisabled = status !== "ready";

  return (
    <div className="capwrap">
      {/* Rail huruf horizontal — fade kiri/kanan menandakan bisa di-scroll */}
      <div className="railwrap">
        <div className="railh" ref={railRef} role="tablist" aria-label="Pilih huruf">
          {CATALOG.map((c, i) => {
            const done = (samples[c.label]?.length ?? 0) >= BISINDO_MIN_SAMPLES;
            return (
              <button
                key={c.label}
                role="tab"
                aria-selected={i === idx}
                aria-label={`Huruf ${c.label}${done ? ", selesai" : ""}`}
                className={`lt${i === idx ? " active" : ""}${done ? " done" : ""}`}
                onClick={() => setIdx(i)}
              >
                {c.label}
                <span className="d" aria-hidden="true">{done ? "✓" : "·"}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Header huruf */}
      <div className="letterhead">
        <div className="big">{entry.label}</div>
        <div className="pills">
          <span className="pill">
            {entry.gestureType === "DYNAMIC" ? "DINAMIS" : "STATIS"}
          </span>
          <span className="pill">{targetHands} tangan</span>
        </div>
      </div>

      {/* Panggung kamera */}
      <div className="stage">
        <video
          ref={videoRef}
          playsInline
          muted
          aria-label="Pratinjau kamera depan"
          style={{ transform: "scaleX(-1)" }}
        />
        <canvas ref={canvasRef} style={{ transform: "scaleX(-1)" }} />

        {status === "loading" && (
          <div className="countdown" style={{ fontSize: 16, padding: 20, textAlign: "center" }}>
            <div>
              <span className="spinner" style={{ marginRight: 10 }} />
              {preload.phase === "downloading"
                ? `Mengunduh model deteksi… ${
                    preload.percent != null
                      ? Math.round(preload.percent * 100) + "%"
                      : ""
                  }`
                : preload.phase === "initializing"
                  ? "Menyiapkan mesin deteksi…"
                  : "Menyalakan kamera…"}
            </div>
            {preload.phase === "downloading" && (
              <span className="bar" style={{ display: "block", marginTop: 12 }}>
                <i
                  style={{
                    width:
                      preload.percent != null
                        ? `${preload.percent * 100}%`
                        : "40%",
                  }}
                />
              </span>
            )}
          </div>
        )}
        {status === "error" && (
          <div className="countdown" style={{ fontSize: 14, padding: 20, textAlign: "center" }}>
            {error}
          </div>
        )}

        {phase === "recording" && (
          <div className="rectag">
            <span className="dot" /> REKAM
            {recRemainMs >= 0 && (
              <span className="rectime">{(recRemainMs / 1000).toFixed(1)}s</span>
            )}
          </div>
        )}
        {phase === "evaluating" && (
          <div className="countdown" aria-live="polite" style={{ fontSize: 15 }}>
            <div>
              <span className="spinner" style={{ marginRight: 10 }} />
              Memeriksa…
            </div>
          </div>
        )}
        {phase === "armed" && (
          <div className="rectag" style={{ borderColor: "var(--accent)", color: "#b9ccff", background: "rgba(91,140,255,.18)" }}>
            <span className="dot" style={{ background: "var(--accent)" }} /> SIAP — bentuk isyarat
          </div>
        )}
        {phase === "countdown" && <div className="countdown">{count}</div>}

        {status === "ready" && phase !== "countdown" && (
          <div className={`badge ${badgeClass}`} role="status" aria-live="polite">
            <span className="dot" aria-hidden="true" />
            <span aria-hidden="true">{badgeEmoji}</span> {badgeText}
          </div>
        )}

        {phase !== "countdown" && (
          <GestureRef
            label={entry.label}
            gestureType={entry.gestureType}
            handCount={targetHands}
          />
        )}
      </div>

      {/* Slot sampel */}
      <div className="slots">
        {Array.from({ length: BISINDO_MIN_SAMPLES }).map((_, i) => (
          <span
            key={i}
            className={`s${i < filled ? " on" : ""}`}
            title={i < filled ? "Klik untuk hapus" : ""}
            onClick={i < filled ? () => deleteSample(i) : undefined}
            style={i < filled ? { cursor: "pointer" } : undefined}
          />
        ))}
        <span className="n">
          {filled} / {BISINDO_MIN_SAMPLES}
          {filled > BISINDO_MIN_SAMPLES ? " +" : ""}
        </span>
      </div>

      {/* Onboarding mode: penjelas singkat, tampil sekali */}
      {showModeHelp && (
        <div className="note" style={{ maxWidth: 340, margin: "0 auto", position: "relative" }}>
          <b>✋ Otomatis</b> (disarankan): cukup bentuk isyarat, rekaman jalan
          sendiri saat pose benar. <b>⏱ Manual</b>: hitung mundur {COUNTDOWN_SECONDS} dtk
          lalu rekam.
          <button
            className="notex"
            aria-label="Tutup penjelasan"
            onClick={() => {
              localStorage.setItem("mv_mode_help_seen", "1");
              setShowModeHelp(false);
            }}
          >
            ✕
          </button>
        </div>
      )}

      {/* Pilih mode rekam */}
      <div className="seg" role="group" aria-label="Mode rekam" style={{ maxWidth: 320, margin: "0 auto" }}>
        <button
          className={mode === "auto" ? "on" : ""}
          aria-pressed={mode === "auto"}
          onClick={() => {
            clearTimers();
            setPhase("idle");
            setMode("auto");
          }}
        >
          ✋ Otomatis
        </button>
        <button
          className={mode === "manual" ? "on" : ""}
          aria-pressed={mode === "manual"}
          onClick={() => {
            clearTimers();
            setPhase("idle");
            setMode("manual");
          }}
        >
          ⏱ Manual
        </button>
      </div>

      {/* Tombol utama */}
      <button
        className={`recbtn${phase === "recording" ? " recording" : ""}${phase === "countdown" || phase === "armed" ? " counting" : ""}`}
        disabled={recordDisabled}
        onClick={onPrimary}
        aria-label={phase === "idle" || phase === "evaluating" ? "Mulai" : "Jeda"}
      >
        {phase === "countdown" ? (
          <span className="cd">{count}</span>
        ) : phase === "armed" ? (
          <span className="cd" style={{ fontSize: 22 }}>⏺</span>
        ) : (
          <span className="core" />
        )}
      </button>
      <div className="center muted" style={{ fontSize: 12 }}>
        {mode === "auto" ? (
          <>
            {(phase === "idle" || phase === "evaluating") &&
              "Tap (atau Spasi) untuk mengaktifkan — lalu cukup bentuk isyarat, rekam jalan sendiri"}
            {phase === "armed" &&
              (liveHands === targetHands
                ? "Tahan pose… merekam otomatis"
                : `Bentuk isyarat (${targetHands} tangan) — badge hijau = mulai`)}
            {phase === "recording" &&
              (entry.gestureType === "DYNAMIC"
                ? "Lakukan gerakannya…"
                : "Tahan pose…")}
          </>
        ) : (
          <>
            {(phase === "idle" || phase === "evaluating" || phase === "armed") &&
              `Tap (atau SPASI) → hitung mundur ${COUNTDOWN_SECONDS} dtk, lalu rekam`}
            {phase === "countdown" && "Posisikan tanganmu… tap lagi untuk batal"}
            {phase === "recording" &&
              (entry.gestureType === "DYNAMIC"
                ? "Lakukan gerakannya…"
                : "Tahan pose…")}
          </>
        )}
      </div>

      {/* Navigasi */}
      <div className="capnav">
        <button
          className="btn secondary"
          onClick={() => setIdx((i) => Math.max(0, i - 1))}
          disabled={idx === 0}
        >
          ◀ Sebelum
        </button>
        <button
          className="btn secondary"
          onClick={() => setIdx((i) => Math.min(CATALOG.length - 1, i + 1))}
          disabled={idx === CATALOG.length - 1}
        >
          Lewati ▶
        </button>
      </div>

      {/* Progres total + lanjut ke review */}
      <div className="progress">
        <span>
          {doneLetters} / {CATALOG.length} huruf
        </span>
        <span className="bar">
          <i style={{ width: `${(doneLetters / CATALOG.length) * 100}%` }} />
        </span>
        <span>{total} sampel</span>
      </div>

      <button
        className="btn green"
        onClick={() => nav("/review")}
        disabled={total === 0}
      >
        Selesai & Tinjau →
      </button>

      {toast && (
        <div
          className={`toast show${toast.kind === "retake" ? " retake" : ""}`}
          role="status"
          aria-live="polite"
        >
          <div className="toast-title">{toast.text}</div>
          {toast.saran && <div className="toast-sub">{toast.saran}</div>}
        </div>
      )}
    </div>
  );
}
