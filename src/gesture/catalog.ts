// PORT dari app/.../gesture/builtin/BuiltinGestureCatalog.kt
// 36 target BISINDO (A–Z, 0–9). handCount & gestureType dari literatur —
// verified=false sampai dikonfirmasi komunitas Tuli.

import { BISINDO_NAMESPACE } from "./constants";
import type { GestureType } from "./types";

export interface CatalogEntry {
  label: string;
  id: string;
  handCount: number;
  gestureType: GestureType;
  verified: boolean;
}

// Huruf SATU tangan (sisanya dua tangan).
const ONE_HAND_LETTERS = new Set(["C", "E", "I", "J", "L", "O", "R", "U", "V", "Z"]);
// Huruf GERAKAN (dynamic), bukan pose statis.
const DYNAMIC_LETTERS = new Set(["J", "R", "Z"]);

function entry(label: string, handCount: number, gestureType: GestureType): CatalogEntry {
  return {
    label,
    id: BISINDO_NAMESPACE + label,
    handCount,
    gestureType,
    verified: false,
  };
}

function build(): CatalogEntry[] {
  const list: CatalogEntry[] = [];
  for (let c = 65; c <= 90; c++) {
    const ch = String.fromCharCode(c);
    list.push(
      entry(
        ch,
        ONE_HAND_LETTERS.has(ch) ? 1 : 2,
        DYNAMIC_LETTERS.has(ch) ? "DYNAMIC" : "STATIC",
      ),
    );
  }
  // Angka 0–9: satu tangan, statis.
  for (let d = 0; d <= 9; d++) list.push(entry(String(d), 1, "STATIC"));
  return list;
}

export const CATALOG: CatalogEntry[] = build();

if (CATALOG.length !== 36) {
  throw new Error(`Katalog harus 36 entri, ada ${CATALOG.length}`);
}

export function byLabel(label: string): CatalogEntry | undefined {
  return CATALOG.find((e) => e.label === label);
}
