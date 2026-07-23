// Tipe inti — cermin GestureModelV2.Frame & DetectedHands (Kotlin).

export type GestureType = "STATIC" | "DYNAMIC";

export type Handedness = "LEFT" | "RIGHT" | "UNKNOWN";

/** Satu landmark mentah dari MediaPipe (x,y,z normalized 0..1 ke citra). */
export interface HandLandmark {
  x: number;
  y: number;
  z: number;
}

/** Satu tangan terdeteksi (mentah, sebelum normalisasi). */
export interface DetectedHand {
  landmarks: HandLandmark[]; // 21
  handedness: Handedness;
  handednessScore: number; // 0..1
  wristX: number; // landmarks[0].x — untuk fallback wrist-x
}

/** Frame ternormalisasi siap ekspor. h1/h2 = 63 float atau null. */
export interface Frame {
  timestampMs: number;
  hand1: number[] | null;
  hand2: number[] | null;
}
