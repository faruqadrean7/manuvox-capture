// Session store + draft persistence (spec §4.3 anti-kehilangan progres).
// Tiap sample lolos → persist ke localStorage per sessionId. Refresh aman.

import type {
  ContributorProfile,
  SamplesByLabel,
  StoredSample,
} from "../gesture/exporter";

const DRAFT_PREFIX = "manuvox.draft.";

export interface SessionDraft {
  profile: ContributorProfile;
  samples: SamplesByLabel;
  updatedAt: number;
}

function key(sessionId: string): string {
  return DRAFT_PREFIX + sessionId;
}

export function saveDraft(draft: SessionDraft): void {
  try {
    localStorage.setItem(
      key(draft.profile.sessionId),
      JSON.stringify({ ...draft, updatedAt: Date.now() }),
    );
  } catch (e) {
    // QuotaExceeded → landmark terlalu banyak. Spec §4.3: pertimbangkan IndexedDB.
    console.warn("Gagal simpan draft (kuota localStorage?):", e);
  }
}

export function loadDraft(sessionId: string): SessionDraft | null {
  try {
    const raw = localStorage.getItem(key(sessionId));
    return raw ? (JSON.parse(raw) as SessionDraft) : null;
  } catch {
    return null;
  }
}

export function clearDraft(sessionId: string): void {
  localStorage.removeItem(key(sessionId));
}

/** Draft paling baru yang belum terkirim (untuk tawaran "Lanjutkan sesi?"). */
export function latestDraft(): SessionDraft | null {
  let best: SessionDraft | null = null;
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (!k || !k.startsWith(DRAFT_PREFIX)) continue;
    try {
      const d = JSON.parse(localStorage.getItem(k) as string) as SessionDraft;
      if (!best || d.updatedAt > best.updatedAt) best = d;
    } catch {
      /* skip */
    }
  }
  return best;
}

/** Jumlah label dengan >= n sample valid. */
export function completedCount(samples: SamplesByLabel, n: number): number {
  return Object.values(samples).filter((s) => s.length >= n).length;
}

export function totalSamples(samples: SamplesByLabel): number {
  return Object.values(samples).reduce((a, s) => a + s.length, 0);
}

export function addSample(
  samples: SamplesByLabel,
  label: string,
  sample: StoredSample,
): SamplesByLabel {
  const list = samples[label] ? [...samples[label], sample] : [sample];
  return { ...samples, [label]: list };
}

export function removeSample(
  samples: SamplesByLabel,
  label: string,
  index: number,
): SamplesByLabel {
  const list = (samples[label] ?? []).filter((_, i) => i !== index);
  return { ...samples, [label]: list };
}
