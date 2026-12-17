// js/validation.js // Input sanitization, XSS prevention, phone normalization, and file validation
import { APP_CONFIG } from "./config.js";

export function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function sanitizeText(value, maxLength = 240) {
  if (value === null || value === undefined) return "";
  const rawLimit = Number(maxLength);
  const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.floor(rawLimit) : 240;
  return String(value)
    .replace(/[<>]/g, "")
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, limit);
}

export function normalizePhoneNumber(phone) {
  const raw = String(phone ?? "").trim();
  if (!raw) return "";

  const digitsOnly = raw.replace(/\D/g, "");
  if (!digitsOnly) return "";

  if (digitsOnly.length === 10 && /^[6-9]\d{9}$/.test(digitsOnly)) {
    return `+91${digitsOnly}`;
  }
  if (digitsOnly.length === 12 && digitsOnly.startsWith("91") && /^91[6-9]\d{9}$/.test(digitsOnly)) {
    return `+${digitsOnly}`;
  }
  if (raw.startsWith("+") && digitsOnly.length >= 10 && digitsOnly.length <= 15) {
    return `+${digitsOnly}`;
  }

  return digitsOnly;
}

export function isValidPhoneNumber(phone) {
  const normalized = normalizePhoneNumber(phone);
  return /^\+[1-9]\d{9,14}$/.test(normalized);
}

export function validatePrescriptionFile(file) {
  if (!file) {
    return { valid: true, error: null };
  }

  const cfg = APP_CONFIG && typeof APP_CONFIG === "object" ? APP_CONFIG : {};
  const maxBytes =
    Number.isFinite(Number(cfg.maxPrescriptionBytes)) && Number(cfg.maxPrescriptionBytes) > 0
      ? Number(cfg.maxPrescriptionBytes)
      : 10 * 1024 * 1024;

  const allowedMimes = Array.isArray(cfg.allowedPrescriptionMimeTypes)
    ? cfg.allowedPrescriptionMimeTypes.map((m) => String(m).toLowerCase())
    : ["image/jpeg", "image/jpg", "image/png", "image/webp", "application/pdf"];

  const allowedExts = Array.isArray(cfg.allowedPrescriptionExtensions)
    ? cfg.allowedPrescriptionExtensions.map((e) => String(e).toLowerCase())
    : [".jpg", ".jpeg", ".png", ".webp", ".pdf"];

  if (typeof file.size === "number" && file.size <= 0) {
    return { valid: false, error: "Selected prescription file is empty." };
  }

  if (typeof file.size === "number" && file.size > maxBytes) {
    const maxMb = (maxBytes / (1024 * 1024)).toFixed(0);
    return { valid: false, error: `Prescription file must be ${maxMb} MB or smaller.` };
  }

  const fileName = String(file.name || "").toLowerCase();
  const mimeType = String(file.type || "").toLowerCase();

  const hasValidExt = allowedExts.some((ext) => fileName.endsWith(ext));
  const hasValidMime = Boolean(mimeType) && allowedMimes.includes(mimeType);

  if (!hasValidExt && !hasValidMime) {
    return {
      valid: false,
      error: "Unsupported file format. Please upload JPG, PNG, WEBP, or PDF."
    };
  }

  return { valid: true, error: null };
}

export function validateTokenPayload({
  uid,
  patientName,
  phoneNumber,
  collectionMode = "pickup",
  deliveryAddress = null,
  priority = "normal"
} = {}) {
  const errors = [];

  if (!uid || String(uid).trim().length === 0) {
    errors.push("Token ke liye pehle login karein.");
  }

  const cleanName = sanitizeText(patientName, 80);
  if (!cleanName || cleanName.length < 2) {
    errors.push("Please enter a valid patient name (at least 2 characters).");
  }

  if (!isValidPhoneNumber(phoneNumber)) {
    errors.push("Please enter a valid 10-digit mobile number.");
  }

  const validModes = ["pickup", "delivery"];
  if (!validModes.includes(collectionMode)) {
    errors.push("Invalid collection mode selected.");
  }

  if (collectionMode === "delivery") {
    const street = sanitizeText(deliveryAddress?.street || "", 180);
    if (!street || street.length < 5) {
      errors.push("Please provide a valid delivery address for home delivery.");
    }
  }

  const validPriorities = ["normal", "emergency"];
  if (!validPriorities.includes(priority)) {
    errors.push("Invalid priority selection.");
  }

  return {
    valid: errors.length === 0,
    errors,
    normalizedPhone: normalizePhoneNumber(phoneNumber)
  };
}
