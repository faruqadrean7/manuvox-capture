// PORT dari app/.../gesture/builtin/CaptureQualityGate.kt
// Menilai satu sample saat rekam; sample jelek ditolak di tempat.

import { BISINDO_MAX_H2_NULL_RATIO } from "./constants";
import { modeHandCount } from "./featureBuilder";
import type { Frame, GestureType } from "./types";

export type Verdict = "OK" | "RETAKE";

export interface Quality {
  frameCount: number;
  handsDetectedMode: number;
  h2NullRatio: number;
  verdict: Verdict;
  reason: string;
}

function h2NullRatio(frames: Frame[]): number {
  if (frames.length === 0) return 1;
  return frames.filter((f) => f.hand2 === null).length / frames.length;
}

export function evaluate(
  frames: Frame[],
  targetHandCount: number,
  gestureType: GestureType,
): Quality {
  if (frames.length === 0) {
    return {
      frameCount: 0,
      handsDetectedMode: 0,
      h2NullRatio: 1,
      verdict: "RETAKE",
      reason: "Tidak ada frame valid (cek cahaya/jarak)",
    };
  }

  const minFrames = gestureType === "DYNAMIC" ? 10 : 1;
  if (frames.length < minFrames) {
    return {
      frameCount: frames.length,
      handsDetectedMode: modeHandCount(frames),
      h2NullRatio: h2NullRatio(frames),
      verdict: "RETAKE",
      reason: `Gerakan terlalu pendek: ${frames.length} < ${minFrames} frame`,
    };
  }

  const mode = modeHandCount(frames);
  if (mode !== targetHandCount) {
    return {
      frameCount: frames.length,
      handsDetectedMode: mode,
      h2NullRatio: h2NullRatio(frames),
      verdict: "RETAKE",
      reason: `Tangan terdeteksi ${mode}, target ${targetHandCount}`,
    };
  }

  if (targetHandCount === 2) {
    const ratio = h2NullRatio(frames);
    if (ratio > BISINDO_MAX_H2_NULL_RATIO) {
      return {
        frameCount: frames.length,
        handsDetectedMode: mode,
        h2NullRatio: ratio,
        verdict: "RETAKE",
        reason: `Tangan kedua terlalu sering hilang (${Math.trunc(ratio * 100)}%)`,
      };
    }
  }

  return {
    frameCount: frames.length,
    handsDetectedMode: mode,
    h2NullRatio: h2NullRatio(frames),
    verdict: "OK",
    reason: "OK",
  };
}
