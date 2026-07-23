// Port dari app/.../util/Constants.kt (bagian gesture/BISINDO).
// Nilai WAJIB identik dengan APK — lihat spec §2 (kontrak kompatibilitas).

export const GESTURE_LANDMARKS_COUNT = 21;
export const GESTURE_VALUES_PER_LANDMARK = 3;
export const GESTURE_TOTAL_VALUES = 63; // 21 * 3

export const GESTURE_HANDEDNESS_MIN_SCORE = 0.7;
export const GESTURE_MAX_FRAMES_RECORDED = 60; // ~2s @ 30fps

export const BISINDO_NAMESPACE = "bisindo:";
export const BISINDO_HAND_SORT = "handedness-left-right";
export const BISINDO_LANGUAGE = "id-ID";
export const BISINDO_MIN_SAMPLES = 3;
export const BISINDO_MAX_H2_NULL_RATIO = 0.3;

// Landmark index penting (MediaPipe hand).
export const WRIST = 0;
export const MIDDLE_MCP = 9;

// MediaPipe HandLandmarker — sesuai HandLandmarkerEngine APK.
export const MIN_HAND_DETECTION_CONFIDENCE = 0.5;
export const MIN_HAND_PRESENCE_CONFIDENCE = 0.5;
export const MIN_TRACKING_CONFIDENCE = 0.3;
export const NUM_HANDS = 2;

// Skema file sesi.
export const REC_SCHEMA_VERSION = "rec-1.0";
export const WEB_APP_VERSION = "web-1.0.0";

// Storage.
export const DATASET_BUCKET = "gesture-datasets";
export const DATASET_PREFIX = "datasets";
