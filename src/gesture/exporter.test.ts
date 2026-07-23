import { describe, it, expect } from "vitest";
import {
  exportSession,
  sessionFileName,
  formatTimestamp,
  type ContributorProfile,
  type SamplesByLabel,
} from "./exporter";
import { evaluate } from "./qualityGate";
import type { Frame } from "./types";

const profile: ContributorProfile = {
  contributorId: "c_8f2d71ab",
  displayName: "Faruq",
  sessionId: "s_91be7c12",
  gender: "P",
  ageRange: "26-35",
  bodyPosture: "sedang",
  handedness: "kanan",
  handSpanCm: 17.5,
  isBisindoNative: false,
};

const frame2hand: Frame = {
  timestampMs: 0,
  hand1: new Array(63).fill(0.1),
  hand2: new Array(63).fill(0.2),
};

describe("sessionFileName (zero-overwrite, spec §2.3)", () => {
  it("wajib prefix bisindo_ dan memuat contributorId+timestamp+sessionId", () => {
    const name = sessionFileName("c_8f2d71ab", "s_91be7c12", "20260622_110000");
    expect(name).toBe("bisindo_c_8f2d71ab_20260622_110000_s_91be7c12.json");
    expect(name.startsWith("bisindo_")).toBe(true); // glob merge.py
  });

  it("dua sessionId beda → nama beda (anti-collision walau timestamp sama)", () => {
    const a = sessionFileName("c_x", "s_aaa", "20260622_110000");
    const b = sessionFileName("c_x", "s_bbb", "20260622_110000");
    expect(a).not.toBe(b);
  });
});

describe("formatTimestamp", () => {
  it("yyyyMMdd_HHmmss dengan padding", () => {
    const d = new Date(2026, 5, 9, 3, 4, 5); // 9 Jun 2026 03:04:05
    expect(formatTimestamp(d)).toBe("20260609_030405");
  });
});

describe("exportSession", () => {
  it("skema rec-1.0 + metadata baru, frame {t,h1,h2}", () => {
    const samples: SamplesByLabel = {
      A: [{ sampleId: "A-c_8f2d71ab-1", frames: [frame2hand] }],
    };
    const json = JSON.parse(exportSession(profile, samples, "2026-06-22T11:00:00Z"));

    expect(json.schemaVersion).toBe("rec-1.0");
    expect(json.captureConvention.handSort).toBe("handedness-left-right");
    // metadata baru
    expect(json.contributor.displayName).toBe("Faruq");
    expect(json.contributor.sessionId).toBe("s_91be7c12");
    expect(json.contributor.createdAt).toBe("2026-06-22T11:00:00Z");
    // gesture id namespace + handCount dari katalog (A = 2 tangan)
    expect(json.gestures[0].id).toBe("bisindo:A");
    expect(json.gestures[0].handCount).toBe(2);
    // frame field names
    const f = json.gestures[0].samples[0].frames[0];
    expect(f).toHaveProperty("t");
    expect(f.h1).toHaveLength(63);
    expect(f.h2).toHaveLength(63);
  });

  it("label tanpa sample tidak ikut diekspor", () => {
    const samples: SamplesByLabel = { A: [], B: [{ sampleId: "x", frames: [frame2hand] }] };
    const json = JSON.parse(exportSession(profile, samples, "2026-06-22T11:00:00Z"));
    expect(json.gestures.map((g: { label: string }) => g.label)).toEqual(["B"]);
  });
});

describe("quality gate ⇄ exporter konsisten (mirror merge.py)", () => {
  it("2-tangan dengan h2 hilang >30% → RETAKE", () => {
    const frames: Frame[] = [
      frame2hand,
      { timestampMs: 33, hand1: new Array(63).fill(0.1), hand2: null },
      { timestampMs: 66, hand1: new Array(63).fill(0.1), hand2: null },
    ];
    const q = evaluate(frames, 2, "STATIC");
    expect(q.verdict).toBe("RETAKE");
  });

  it("statis 1 frame 2-tangan → OK", () => {
    expect(evaluate([frame2hand], 2, "STATIC").verdict).toBe("OK");
  });

  it("dynamic < 10 frame → RETAKE", () => {
    const frames = Array.from({ length: 5 }, (_, i) => ({
      timestampMs: i * 33,
      hand1: new Array(63).fill(0.1),
      hand2: null,
    }));
    expect(evaluate(frames, 1, "DYNAMIC").verdict).toBe("RETAKE");
  });
});

describe("catalog", () => {
  it("36 entri, J/R/Z dynamic, angka 1 tangan", async () => {
    const { CATALOG, byLabel } = await import("./catalog");
    expect(CATALOG.length).toBe(36);
    expect(byLabel("J")?.gestureType).toBe("DYNAMIC");
    expect(byLabel("R")?.gestureType).toBe("DYNAMIC");
    expect(byLabel("Z")?.gestureType).toBe("DYNAMIC");
    expect(byLabel("A")?.handCount).toBe(2);
    expect(byLabel("C")?.handCount).toBe(1);
    expect(byLabel("5")?.handCount).toBe(1);
  });
});
