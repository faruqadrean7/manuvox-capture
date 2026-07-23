// Preload engine deteksi tangan LEBIH AWAL (mis. saat SetupSession), bukan menunggu
// layar Capture. Tujuannya: saat kontributor mengisi demografi (~10-20 dtk), model
// 7.8MB + runtime WASM sudah terunduh di background → Capture terasa instan.
//
// Progress unduh model dilaporkan via pola subscribe sederhana agar layar mana pun
// bisa menampilkan progress bar tanpa prop-drilling.

import { useEffect, useState } from "react";
import { getHandLandmarker, MODEL_URL } from "./handLandmarker";

export type PreloadPhase = "idle" | "downloading" | "initializing" | "ready" | "error";

export interface PreloadState {
  phase: PreloadPhase;
  /** 0..1 progres unduh model; null bila server tak kirim Content-Length. */
  percent: number | null;
  error: string | null;
}

let state: PreloadState = { phase: "idle", percent: null, error: null };
const listeners = new Set<(s: PreloadState) => void>();
let started = false;

function setState(patch: Partial<PreloadState>) {
  state = { ...state, ...patch };
  for (const l of listeners) l(state);
}

export function getPreloadState(): PreloadState {
  return state;
}

export function subscribePreload(fn: (s: PreloadState) => void): () => void {
  listeners.add(fn);
  fn(state); // segera kirim state terkini
  return () => listeners.delete(fn);
}

/**
 * Unduh model dengan progress (streaming reader), lalu inisialisasi engine.
 * Idempotent: aman dipanggil berkali-kali; hanya berjalan sekali. Tidak pernah
 * throw — kegagalan direkam di state.error (Capture punya fallback sendiri).
 */
export async function preloadEngine(): Promise<void> {
  if (started) return;
  started = true;

  // 1) Unduh model dengan progress agar masuk HTTP cache. getHandLandmarker()
  //    kemudian mem-fetch URL yang sama → hit cache, tak mengunduh dua kali.
  try {
    setState({ phase: "downloading", percent: null, error: null });
    const res = await fetch(MODEL_URL);
    if (!res.ok) throw new Error(`model ${res.status}`);

    const total = Number(res.headers.get("Content-Length")) || 0;
    if (res.body && total > 0) {
      const reader = res.body.getReader();
      let received = 0;
      // Konsumsi stream untuk melacak progress; hasilnya cukup menghangatkan cache.
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        received += value?.length ?? 0;
        setState({ percent: Math.min(received / total, 1) });
      }
    } else {
      // Tanpa Content-Length → tak bisa hitung %; tetap tuntaskan agar ter-cache.
      await res.arrayBuffer();
      setState({ percent: null });
    }
  } catch (e) {
    // Unduh manual gagal (mis. CORS pada URL eksternal) bukan fatal — biarkan
    // engine mengunduh sendiri di langkah berikut. Jangan set error dulu.
    setState({ percent: null });
  }

  // 2) Inisialisasi engine (WASM + model). Ini yang menentukan siap/tidak.
  try {
    setState({ phase: "initializing" });
    await getHandLandmarker();
    setState({ phase: "ready", percent: 1 });
  } catch (e) {
    setState({ phase: "error", error: (e as Error).message });
  }
}

/** Hook React: subscribe ke progress preload untuk menampilkan progress bar. */
export function usePreload(): PreloadState {
  const [s, setS] = useState<PreloadState>(getPreloadState);
  useEffect(() => subscribePreload(setS), []);
  return s;
}
