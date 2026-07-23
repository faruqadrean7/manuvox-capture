// Identitas kontributor anonim (spec §2.2) + sessionId (§2.3).
// Tanpa login/email — contributorId auto-generate, persist di localStorage.

const LS_KEY = "manuvox.identity.v1";

export interface Identity {
  displayName: string;
  contributorId: string; // "c_" + 8 hex pertama dari UUID
  fullUuid: string; // UUID penuh — sumber kebenaran, margin tabrakan lebih besar
}

function uuid(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  // Fallback (browser sangat lama) — cukup untuk anti-bentrok praktis.
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

/** Bentuk pendek "c_xxxxxxxx" dari sebuah UUID. */
export function shortId(fullUuid: string): string {
  return "c_" + fullUuid.replace(/-/g, "").slice(0, 8);
}

export function loadIdentity(): Identity | null {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Identity;
    if (!parsed.contributorId || !parsed.fullUuid) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function createIdentity(displayName: string): Identity {
  const fullUuid = uuid();
  const id: Identity = {
    displayName: displayName.trim() || "Anonim",
    contributorId: shortId(fullUuid),
    fullUuid,
  };
  localStorage.setItem(LS_KEY, JSON.stringify(id));
  return id;
}

export function saveIdentity(id: Identity): void {
  localStorage.setItem(LS_KEY, JSON.stringify(id));
}

/**
 * Import contributorId lama (recovery, §4.2). Menerima "c_<hex>" atau UUID penuh.
 * Tanpa verifikasi server (anonim) — kepercayaan di tangan kontributor.
 */
export function importIdentity(raw: string, displayName: string): Identity | null {
  const v = raw.trim();
  const isShort = /^c_[0-9a-fA-F]{6,}$/.test(v);
  const isUuid = /^[0-9a-fA-F-]{32,36}$/.test(v);
  if (!isShort && !isUuid) return null;

  const fullUuid = isUuid ? v.toLowerCase() : v; // kalau hanya short, simpan apa adanya
  const id: Identity = {
    displayName: displayName.trim() || "Anonim",
    contributorId: isShort ? v.toLowerCase() : shortId(fullUuid),
    fullUuid,
  };
  saveIdentity(id);
  return id;
}

/** sessionId baru per sesi capture (§2.3). Digenerate saat sesi MULAI. */
export function newSessionId(): string {
  return "s_" + uuid().replace(/-/g, "").slice(0, 8);
}
