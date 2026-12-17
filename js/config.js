// js/config.js // MediQueue Configuration, Firebase Setup, Constants & State Transitions
export const APP_CONFIG = Object.freeze({
  appName: "MediQueue",
  projectId: "mediqueue-4a2b6",
  avgServiceMinutesPerPatient: 4,
  maxPrescriptionBytes: 10 * 1024 * 1024,
  allowedPrescriptionMimeTypes: [
    "image/jpeg",
    "image/jpg",
    "image/png",
    "image/webp",
    "application/pdf"
  ],
  allowedPrescriptionExtensions: [".jpg", ".jpeg", ".png", ".webp", ".pdf"],
  storageKeys: Object.freeze({
    tokens: "mediqueue_local_tokens_v1",
    counterUnlocked: "mediqueue_counter_unlocked_v1",
    activeCounter: "mediqueue_active_counter_v1",
    userProfile: "mediqueue_user_profile_v1"
  })
});

// "google" = free. "phone" = SMS OTP (Blaze plan, paid)
export const AUTH_MODE = "google";

// Firebase Console > Project settings > Your apps se copy karein
export const FIREBASE_CONFIG = Object.freeze({
  apiKey: "AIzaSyAfQafarOSUvFUUUC1wXnPNRmzheZyYUzM",
  authDomain: "mediqueue-4a2b6.firebaseapp.com",
  projectId: "mediqueue-4a2b6",
  storageBucket: "mediqueue-4a2b6.firebasestorage.app",
  messagingSenderId: "1043943227554",
  appId: "1:1043943227554:web:26fee5512621e504a197fb"
});

export const TOKEN_STATUSES = Object.freeze({
  WAITING: "waiting",
  PREPARING: "preparing",
  READY: "ready",
  COMPLETED: "completed",
  CANCELLED: "cancelled"
});

export const VALID_STATUS_TRANSITIONS = Object.freeze({
  [TOKEN_STATUSES.WAITING]: [
    TOKEN_STATUSES.PREPARING,
    TOKEN_STATUSES.READY,
    TOKEN_STATUSES.CANCELLED
  ],
  [TOKEN_STATUSES.PREPARING]: [
    TOKEN_STATUSES.READY,
    TOKEN_STATUSES.COMPLETED,
    TOKEN_STATUSES.CANCELLED
  ],
  [TOKEN_STATUSES.READY]: [
    TOKEN_STATUSES.COMPLETED,
    TOKEN_STATUSES.CANCELLED
  ],
  [TOKEN_STATUSES.COMPLETED]: [],
  [TOKEN_STATUSES.CANCELLED]: []
});

export const DELIVERY_STATUSES = Object.freeze([
  "pending",
  "packing",
  "accepted",
  "rejected",
  "picked_up",
  "failed",
  "out_for_delivery",
  "delivered",
  "cancelled"
]);
