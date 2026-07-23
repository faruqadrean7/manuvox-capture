// Upload langsung ke Supabase Storage REST (anon key, spec §6).
// Tanpa SDK — fetch sederhana, sama pola dengan SupabaseStorageService APK.

import { DATASET_BUCKET, DATASET_PREFIX } from "../gesture/constants";

const URL_BASE = (import.meta.env.VITE_SUPABASE_URL || "").replace(/\/$/, "");
const ANON = import.meta.env.VITE_SUPABASE_ANON_KEY || "";
const BUCKET = import.meta.env.VITE_DATASET_BUCKET || DATASET_BUCKET;

export function isConfigured(): boolean {
  return Boolean(URL_BASE && ANON);
}

export interface UploadResult {
  publicUrl: string;
  path: string;
}

/**
 * Upload satu file sesi JSON. Path: datasets/<contributorId>/<fileName>.
 * x-upsert hanya idempotensi retry (nama sudah unik via sessionId, spec §6.3).
 */
export async function uploadSession(
  contributorId: string,
  fileName: string,
  json: string,
): Promise<UploadResult> {
  if (!isConfigured()) throw new Error("Supabase belum dikonfigurasi (.env.local)");
  const path = `${DATASET_PREFIX}/${contributorId}/${fileName}`;
  const url = `${URL_BASE}/storage/v1/object/${BUCKET}/${path}`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${ANON}`,
      apikey: ANON,
      "Content-Type": "application/json",
      "x-upsert": "true",
    },
    body: json,
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Upload gagal (${res.status}): ${body}`);
  }
  return {
    publicUrl: `${URL_BASE}/storage/v1/object/public/${BUCKET}/${path}`,
    path,
  };
}

// ── Admin: list & download (anon read, butuh policy SELECT) ──

export interface StorageItem {
  name: string;
  id: string | null; // null = folder
}

async function listFolder(prefix: string): Promise<StorageItem[]> {
  const url = `${URL_BASE}/storage/v1/object/list/${BUCKET}`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${ANON}`,
      apikey: ANON,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      prefix: prefix ? prefix + "/" : "",
      limit: 1000,
      sortBy: { column: "name", order: "asc" },
    }),
  });
  if (!res.ok) throw new Error(`List gagal (${res.status})`);
  return (await res.json()) as StorageItem[];
}

/** List rekursif semua file .json di datasets/ (cermin pull.py). */
export async function listDatasets(): Promise<string[]> {
  const files: string[] = [];
  const stack = [DATASET_PREFIX];
  while (stack.length) {
    const cur = stack.pop() as string;
    const items = await listFolder(cur);
    for (const it of items) {
      if (!it.name) continue;
      const full = cur ? `${cur}/${it.name}` : it.name;
      if (it.id === null) stack.push(full);
      else if (it.name.endsWith(".json")) files.push(full);
    }
  }
  return files;
}

export async function downloadJson(objectPath: string): Promise<unknown> {
  const url = `${URL_BASE}/storage/v1/object/${BUCKET}/${objectPath}`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${ANON}`, apikey: ANON },
  });
  if (!res.ok) throw new Error(`Download gagal (${res.status})`);
  return res.json();
}
