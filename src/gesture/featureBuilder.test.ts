import { describe, it, expect } from "vitest";
import { assignSlots, normalize, modeHandCount, buildFrame } from "./featureBuilder";
import type { DetectedHand, HandLandmark, Frame } from "./types";

// 21 landmark dummy: wrist di (0.5,0.5,0), middle_mcp[9] digeser supaya skala != 0.
function makeLandmarks(offset = 0): HandLandmark[] {
  const lm: HandLandmark[] = [];
  for (let i = 0; i < 21; i++) {
    lm.push({ x: 0.5 + i * 0.001 + offset, y: 0.5 + i * 0.002, z: i * 0.0005 });
  }
  // pastikan landmark[9] cukup jauh dari wrist agar scale > 0
  lm[9] = { x: 0.6 + offset, y: 0.7, z: 0.1 };
  return lm;
}

function hand(handedness: DetectedHand["handedness"], score: number, wristX: number): DetectedHand {
  const landmarks = makeLandmarks(wristX - 0.5);
  landmarks[0] = { x: wristX, y: 0.5, z: 0 };
  return { landmarks, handedness, handednessScore: score, wristX };
}

describe("normalize", () => {
  it("menghasilkan 63 nilai dan wrist jadi origin (0,0,0)", () => {
    const out = normalize(makeLandmarks());
    expect(out.length).toBe(63);
    expect(out[0]).toBeCloseTo(0, 6);
    expect(out[1]).toBeCloseTo(0, 6);
    expect(out[2]).toBeCloseTo(0, 6);
  });

  it("invarian terhadap translasi (geser semua landmark → output sama)", () => {
    const a = normalize(makeLandmarks(0));
    const b = normalize(makeLandmarks(0.1)); // geser x
    // geseran x seragam dihapus wrist-relative; y/z identik → sebagian besar sama
    for (let i = 0; i < a.length; i++) expect(a[i]).toBeCloseTo(b[i], 6);
  });

  it("array kosong bila jumlah landmark salah", () => {
    expect(normalize([{ x: 0, y: 0, z: 0 }]).length).toBe(0);
  });
});

describe("assignSlots", () => {
  it("LEFT→slot1, RIGHT→slot2 saat skor tinggi & label beda", () => {
    const left = hand("LEFT", 0.9, 0.3);
    const right = hand("RIGHT", 0.9, 0.7);
    // urutan input sengaja dibalik (right dulu)
    const [s1, s2] = assignSlots([right, left]);
    expect(s1).toBe(left);
    expect(s2).toBe(right);
  });

  it("fallback wrist-x menaik saat skor rendah", () => {
    const a = hand("LEFT", 0.5, 0.8); // skor rendah
    const b = hand("RIGHT", 0.5, 0.2);
    const [s1, s2] = assignSlots([a, b]);
    expect(s1).toBe(b); // wristX lebih kecil → slot1
    expect(s2).toBe(a);
  });

  it("fallback wrist-x saat label sama", () => {
    const a = hand("LEFT", 0.9, 0.6);
    const b = hand("LEFT", 0.9, 0.4);
    const [s1] = assignSlots([a, b]);
    expect(s1).toBe(b);
  });

  it("satu tangan → slot2 null", () => {
    const [s1, s2] = assignSlots([hand("LEFT", 0.9, 0.5)]);
    expect(s1).not.toBeNull();
    expect(s2).toBeNull();
  });
});

describe("buildFrame", () => {
  it("dua tangan terisi h1 & h2", () => {
    const f = buildFrame([hand("LEFT", 0.9, 0.3), hand("RIGHT", 0.9, 0.7)], 33);
    expect(f.hand1?.length).toBe(63);
    expect(f.hand2?.length).toBe(63);
    expect(f.timestampMs).toBe(33);
  });
});

describe("modeHandCount", () => {
  const fr = (h1: boolean, h2: boolean): Frame => ({
    timestampMs: 0,
    hand1: h1 ? new Array(63).fill(0) : null,
    hand2: h2 ? new Array(63).fill(0) : null,
  });

  it("modus, bukan frame terakhir", () => {
    // 3 frame 2-tangan, 1 frame 1-tangan → modus 2
    const frames = [fr(true, true), fr(true, true), fr(true, true), fr(true, false)];
    expect(modeHandCount(frames)).toBe(2);
  });

  it("kosong → 0", () => {
    expect(modeHandCount([])).toBe(0);
  });
});
