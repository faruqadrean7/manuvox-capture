// PORT dari app/.../gesture/builtin/BuiltinGestureExporter.kt
// Susun JSON file-sesi "rec-1.0" yang dikonsumsi tools/bisindo/merge.py.
// Metadata baru (displayName/sessionId/createdAt) backward-compatible — pipeline
// Python pakai .get() field eksplisit, field ekstra diabaikan (spec §2.1).

import {
  BISINDO_HAND_SORT,
  BISINDO_NAMESPACE,
  REC_SCHEMA_VERSION,
  WEB_APP_VERSION,
} from "./constants";
import { byLabel } from "./catalog";
import type { Frame, GestureType } from "./types";

export type Gender = "L" | "P";
export type AgeRange = "<18" | "18-25" | "26-35" | "36-50" | ">50";
export type BodyPosture = "kecil" | "sedang" | "besar";
export type HandednessPref = "kanan" | "kiri";

export interface ContributorProfile {
  contributorId: string;
  displayName: string;
  sessionId: string;
  gender: Gender;
  ageRange: AgeRange;
  bodyPosture: BodyPosture;
  handedness: HandednessPref;
  handSpanCm: number | null;
  isBisindoNative: boolean;
}

/** Satu sample tersimpan (label → daftar sample). */
export interface StoredSample {
  sampleId: string;
  frames: Frame[];
}

/** Map label → samples. */
export type SamplesByLabel = Record<string, StoredSample[]>;

interface FrameDto {
  t: number;
  h1: number[] | null;
  h2: number[] | null;
}

/** Susun JSON string file-sesi. createdAt di-inject pemanggil (testable). */
export function exportSession(
  profile: ContributorProfile,
  samplesByLabel: SamplesByLabel,
  createdAtIso: string,
): string {
  const gestures = Object.entries(samplesByLabel)
    .filter(([, samples]) => samples.length > 0)
    .map(([label, samples]) => {
      const cat = byLabel(label);
      return {
        id: BISINDO_NAMESPACE + label,
        label,
        word: label,
        handCount: cat?.handCount ?? 1,
        gestureType: (cat?.gestureType ?? "STATIC") as GestureType,
        referenceSource: "",
        samples: samples.map((s) => ({
          sampleId: s.sampleId,
          frames: s.frames.map(
            (f): FrameDto => ({ t: f.timestampMs, h1: f.hand1, h2: f.hand2 }),
          ),
        })),
      };
    });

  const root = {
    schemaVersion: REC_SCHEMA_VERSION,
    appVersion: WEB_APP_VERSION,
    capturedAt: createdAtIso,
    captureConvention: { handSort: BISINDO_HAND_SORT },
    contributor: {
      contributorId: profile.contributorId,
      displayName: profile.displayName,
      sessionId: profile.sessionId,
      createdAt: createdAtIso,
      gender: profile.gender,
      ageRange: profile.ageRange,
      bodyPosture: profile.bodyPosture,
      handedness: profile.handedness,
      handSpanCm: profile.handSpanCm,
      isBisindoNative: profile.isBisindoNative,
    },
    gestures,
  };

  return JSON.stringify(root);
}

/**
 * Nama file zero-overwrite (spec §2.3): WAJIB prefix `bisindo_` (glob merge.py)
 * + basename unik global (pull.py flatten ke basename).
 *   bisindo_<contributorId>_<timestamp>_<sessionId>.json
 * timestamp: yyyyMMdd_HHmmss (di-inject pemanggil agar deterministik/testable).
 */
export function sessionFileName(
  contributorId: string,
  sessionId: string,
  timestamp: string,
): string {
  return `bisindo_${contributorId}_${timestamp}_${sessionId}.json`;
}

/** Format timestamp yyyyMMdd_HHmmss dari Date. */
export function formatTimestamp(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return (
    `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}_` +
    `${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`
  );
}

/** sampleId konsisten: <label>-<contributorId>-<n>. */
export function makeSampleId(label: string, contributorId: string, n: number): string {
  return `${label}-${contributorId}-${n}`;
}
