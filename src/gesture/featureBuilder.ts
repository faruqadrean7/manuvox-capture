// PORT 1:1 dari app/.../gesture/FeatureBuilder.kt
// Math murni — di-unit-test silang terhadap fixture Kotlin (spec §5).
//
// KONVENSI TANGAN (dikunci, harus identik APK):
//   hand1 = Handedness.LEFT, hand2 = RIGHT bila kedua skor >= 0.7 DAN label beda.
//   Selain itu fallback wrist-x menaik (slot1 = lebih kiri di frame).
//
// NORMALISASI:
//   1. wrist-relative: p' = p - p_wrist
//   2. hand-size scale: s = max(|middle_mcp - wrist|, eps), p'' = p'/s

import {
  GESTURE_LANDMARKS_COUNT,
  GESTURE_TOTAL_VALUES,
  GESTURE_HANDEDNESS_MIN_SCORE,
  WRIST,
  MIDDLE_MCP,
} from "./constants";
import type { DetectedHand, Frame, HandLandmark } from "./types";

const EPS = 1e-6;

/** Susun satu frame ternormalisasi dari deteksi mentah. */
export function buildFrame(hands: DetectedHand[], timestampMs: number): Frame {
  const valid = hands.filter((h) => h.landmarks.length === GESTURE_LANDMARKS_COUNT);
  const [first, second] = assignSlots(valid);
  return {
    timestampMs,
    hand1: first ? normalize(first.landmarks) : null,
    hand2: second ? normalize(second.landmarks) : null,
  };
}

/**
 * Tentukan (slot1, slot2) dari daftar tangan valid.
 * 2 tangan: handedness bila meyakinkan & beda (LEFT→slot1, RIGHT→slot2);
 * selain itu fallback wrist-x menaik. 0/1 tangan: trivial.
 */
export function assignSlots(
  valid: DetectedHand[],
): [DetectedHand | null, DetectedHand | null] {
  if (valid.length === 0) return [null, null];
  if (valid.length === 1) return [valid[0], null];

  const a = valid[0];
  const b = valid[1];
  const confident =
    a.handednessScore >= GESTURE_HANDEDNESS_MIN_SCORE &&
    b.handednessScore >= GESTURE_HANDEDNESS_MIN_SCORE;
  const distinct =
    a.handedness !== b.handedness &&
    a.handedness !== "UNKNOWN" &&
    b.handedness !== "UNKNOWN";

  if (confident && distinct) {
    const left = a.handedness === "LEFT" ? a : b;
    const right = a.handedness === "LEFT" ? b : a;
    return [left, right];
  }
  // Fallback: wrist-x menaik (slot1 = lebih kiri di frame).
  return a.wristX <= b.wristX ? [a, b] : [b, a];
}

/** Normalisasi 21 landmark satu tangan → number[63]. [] bila jumlah salah. */
export function normalize(landmarks: HandLandmark[]): number[] {
  if (landmarks.length !== GESTURE_LANDMARKS_COUNT) return [];

  const wrist = landmarks[WRIST];
  const out = new Array<number>(GESTURE_TOTAL_VALUES);
  for (let i = 0; i < landmarks.length; i++) {
    out[i * 3] = landmarks[i].x - wrist.x;
    out[i * 3 + 1] = landmarks[i].y - wrist.y;
    out[i * 3 + 2] = landmarks[i].z - wrist.z;
  }

  // Skala = jarak middle-MCP ke wrist (sudah wrist-relative).
  const mcpX = out[MIDDLE_MCP * 3];
  const mcpY = out[MIDDLE_MCP * 3 + 1];
  const mcpZ = out[MIDDLE_MCP * 3 + 2];
  const scale = Math.max(Math.sqrt(mcpX * mcpX + mcpY * mcpY + mcpZ * mcpZ), EPS);

  for (let i = 0; i < out.length; i++) out[i] /= scale;
  return out;
}

/** Jumlah tangan hadir di satu frame (0/1/2). Sumber kebenaran tunggal. */
export function handsInFrame(frame: Frame): number {
  return (frame.hand1 !== null ? 1 : 0) + (frame.hand2 !== null ? 1 : 0);
}

/**
 * Modus jumlah tangan di seluruh window. Dipakai bersama quality gate (rekam)
 * & classifier (deteksi) — bukan frame terakhir yang rentan oklusi sesaat.
 */
export function modeHandCount(frames: Frame[]): number {
  if (frames.length === 0) return 0;
  const counts = [0, 0, 0];
  for (const f of frames) {
    const n = Math.min(Math.max(handsInFrame(f), 0), 2);
    counts[n]++;
  }
  let best = 0;
  for (let i = 1; i <= 2; i++) if (counts[i] > counts[best]) best = i;
  return best;
}
