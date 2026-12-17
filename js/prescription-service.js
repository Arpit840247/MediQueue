// js/prescription-service.js
// Camera Stream Capture, Gallery Prescription Attachment, Photo/PDF Medicine Extraction & Token Slip Formatter
import { validatePrescriptionFile } from "./validation.js";

let activeStream = null;
let selectedFile = null;
let previewObjectUrl = "";
let extractedMedicines = [];

// Default Medicine Price Catalog (aap ismein apni dukaan ki aur dawaiyan & rates jod sakte hain)
export const MEDICINE_PRICE_CATALOG = [
  { name: "Paracetamol 650mg", aliases: ["paracetamol", "dolo", "dolo 650", "pcm"], unitPrice: 30, unit: "strip" },
  { name: "Azithromycin 500mg", aliases: ["azithromycin", "azithral", "azee"], unitPrice: 120, unit: "strip" },
  { name: "Amoxicillin + Clavulanic Acid 625mg", aliases: ["amoxicillin", "augmentin", "moxikind", "clavam"], unitPrice: 205, unit: "strip" },
  { name: "Pantoprazole 40mg", aliases: ["pantoprazole", "pan 40", "pantocid"], unitPrice: 155, unit: "strip" },
  { name: "Cetirizine 10mg", aliases: ["cetirizine", "cetzine", "okacet"], unitPrice: 20, unit: "strip" },
  { name: "Levocetirizine 5mg", aliases: ["levocetirizine", "levocet", "xyzal"], unitPrice: 65, unit: "strip" },
  { name: "Metformin 500mg", aliases: ["metformin", "glycomet"], unitPrice: 45, unit: "strip" },
  { name: "Atorvastatin 10mg", aliases: ["atorvastatin", "atorva", "lipitor"], unitPrice: 95, unit: "strip" },
  { name: "Vitamin D3 60K", aliases: ["vitamin d3", "cholecalciferol", "uprise d3", "calcirol"], unitPrice: 130, unit: "strip" },
  { name: "ORS Sachet", aliases: ["ors", "electral"], unitPrice: 22, unit: "pack" },
  { name: "Cough Syrup 100ml", aliases: ["cough syrup", "benadryl", "ascoril", "grilinctus"], unitPrice: 118, unit: "bottle" }
];

export function getSelectedPrescriptionFile() {
  return selectedFile;
}

export function getPrescriptionPreviewUrl() {
  return previewObjectUrl;
}

export function getExtractedMedicines() {
  return extractedMedicines;
}

export function clearPrescriptionAttachment() {
  selectedFile = null;
  extractedMedicines = [];
  if (previewObjectUrl) {
    try {
      URL.revokeObjectURL(previewObjectUrl);
    } catch (_) {}
    previewObjectUrl = "";
  }
}

export function formatFileSize(bytes) {
  const size = Number(bytes);
  if (!Number.isFinite(size) || size <= 0) return "0 B";
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / (1024 * 1024)).toFixed(2)} MB`;
}

export function attachPrescriptionFile(file) {
  const check = validatePrescriptionFile(file);
  if (!check.valid) {
    throw new Error(check.error || "Invalid prescription file.");
  }

  clearPrescriptionAttachment();
  selectedFile = file;

  const mimeType = String(file.type || "").toLowerCase();
  const isImage =
    mimeType.startsWith("image/") || /\.(jpg|jpeg|png|webp)$/i.test(String(file.name || ""));

  if (isImage && typeof URL !== "undefined" && typeof URL.createObjectURL === "function") {
    try {
      previewObjectUrl = URL.createObjectURL(file);
    } catch (_) {
      previewObjectUrl = "";
    }
  }

  return {
    fileName: file.name || "prescription",
    fileType: file.type || (isImage ? "image/jpeg" : "application/octet-stream"),
    fileSizeLabel: formatFileSize(file.size),
    isImage,
    previewUrl: previewObjectUrl
  };
}

export async function startRearCamera(videoElement) {
  if (
    typeof navigator === "undefined" ||
    !navigator.mediaDevices ||
    !navigator.mediaDevices.getUserMedia
  ) {
    throw new Error("Camera API is unavailable in this browser. Use Upload Prescription instead.");
  }

  stopCameraStream(videoElement);

  try {
    activeStream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: { ideal: "environment" },
        width: { ideal: 1280 },
        height: { ideal: 720 }
      },
      audio: false
    });
  } catch (rearErr) {
    if (rearErr?.name === "NotAllowedError" || rearErr?.name === "PermissionDeniedError") {
      throw new Error("Camera permission denied. Allow camera access or upload from gallery.");
    }
    try {
      activeStream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: false
      });
    } catch (fallbackErr) {
      if (
        fallbackErr?.name === "NotAllowedError" ||
        fallbackErr?.name === "PermissionDeniedError"
      ) {
        throw new Error("Camera permission denied. Allow camera access or upload from gallery.");
      }
      throw new Error("Unable to access device camera. Use gallery upload instead.");
    }
  }

  if (videoElement) {
    videoElement.srcObject = activeStream;
    videoElement.setAttribute("playsinline", "true");
    videoElement.muted = true;
    try {
      await videoElement.play();
    } catch (_) {}
  }

  return activeStream;
}

export async function captureCanvasPhoto(videoElement, canvasElement) {
  if (!activeStream || !videoElement || !canvasElement) {
    throw new Error("Camera is not active. Click Open Camera first.");
  }

  const width = videoElement.videoWidth || 1280;
  const height = videoElement.videoHeight || 720;
  canvasElement.width = width;
  canvasElement.height = height;

  const ctx = canvasElement.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas context unavailable.");
  }

  ctx.drawImage(videoElement, 0, 0, width, height);

  const blob = await new Promise((resolve) => {
    try {
      canvasElement.toBlob(resolve, "image/jpeg", 0.88);
    } catch (_) {
      resolve(null);
    }
  });

  if (!blob) {
    throw new Error("Failed to capture photo from camera stream.");
  }

  const capturedFile = new File([blob], `prescription_${Date.now()}.jpg`, {
    type: "image/jpeg",
    lastModified: Date.now()
  });

  stopCameraStream(videoElement);
  return attachPrescriptionFile(capturedFile);
}

export function stopCameraStream(videoElement = null) {
  if (activeStream) {
    try {
      activeStream.getTracks().forEach((track) => track.stop());
    } catch (_) {}
    activeStream = null;
  }
  if (videoElement) {
    try {
      videoElement.srcObject = null;
    } catch (_) {}
  }
}

export function isCameraRunning() {
  return Boolean(activeStream);
}

// ============================================================================
// NEW: Photo (OCR) / PDF Prescription Extraction, Price Matching & Token Slip
// ============================================================================

// OCR se pehle photo ko bada, black-white aur zyada saaf contrast wali banate hain
async function prepareForOcr(file) {
  try {
    const img = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(3, 1800 / Math.max(img.width, img.height));
    const canvas = document.createElement("canvas");
    canvas.width = img.width * scale;
    canvas.height = img.height * scale;
    const ctx = canvas.getContext("2d");
    ctx.filter = "grayscale(1) contrast(1.5)";
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas;
  } catch (_) {
    return file;
  }
}

/**
 * Photo / Image prescription se OCR ke zariye text extract karta hai
 */
export async function extractTextFromImagePrescription(file = selectedFile) {
  if (!file) return "";

  const fileName = String(file.name || "").toLowerCase();
  const mimeType = String(file.type || "").toLowerCase();
  const isImage = mimeType.startsWith("image/") || /\.(jpg|jpeg|png|webp)$/i.test(fileName);
  if (!isImage) return "";

  // 1. Agar Tesseract.js (`window.Tesseract`) loaded hai toh image se real OCR text nikaalein
  if (typeof window !== "undefined" && window.Tesseract && typeof window.Tesseract.recognize === "function") {
    try {
      const source = await prepareForOcr(file);
      const result = await window.Tesseract.recognize(source, "eng");
      const ocrText = String(result?.data?.text || "").trim();
      if (ocrText) return ocrText;
    } catch (ocrErr) {
      console.warn("[MediQueue OCR] Image OCR failed:", ocrErr?.message || ocrErr);
    }
  }

  // OCR fail ho to kuch bhi andaaza na lagayein
  return "";
}

/**
 * Uploaded Photo ya PDF prescription se raw text extract karta hai
 */
export async function extractTextFromPrescription(file = selectedFile) {
  if (!file) {
    throw new Error("No prescription file selected.");
  }

  const fileName = String(file.name || "").toLowerCase();
  const mimeType = String(file.type || "").toLowerCase();

  // Photo / Image prescription OCR support
  const isImage = mimeType.startsWith("image/") || /\.(jpg|jpeg|png|webp)$/i.test(fileName);
  if (isImage) {
    return await extractTextFromImagePrescription(file);
  }

  // Plain text / JSON / CSV prescription support
  if (mimeType.startsWith("text/") || /\.(txt|csv)$/i.test(fileName)) {
    return await file.text();
  }

  // PDF text extraction (digital PDFs ke text streams aur fallback UTF-8/Latin1 scan)
  if (mimeType === "application/pdf" || fileName.endsWith(".pdf")) {
    if (typeof window !== "undefined" && window.pdfjsLib) {
      const arrayBuffer = await file.arrayBuffer();
      const pdf = await window.pdfjsLib.getDocument({ data: arrayBuffer }).promise;
      let fullText = "";
      for (let pageNum = 1; pageNum <= pdf.numPages; pageNum += 1) {
        const page = await pdf.getPage(pageNum);
        const content = await page.getTextContent();
        const pageStrings = content.items.map((item) => item.str || "");
        fullText += pageStrings.join(" ") + "\n";
      }
      if (fullText.trim()) return fullText.trim();
    }

    const buffer = await file.arrayBuffer();
    const rawPdf = new TextDecoder("latin1").decode(buffer);
    const matches = [...rawPdf.matchAll(/\(([^()\\]{2,120})\)\s*(?:Tj|'|")/g)];
    const extracted = matches.map((m) => m[1]).join("\n").trim();
    return extracted;
  }

  return "";
}

/**
 * Extracted text se SIRF catalog medicines aur unka apna unitPrice match karta hai.
 * Unmatched/noisy OCR lines aur ₹50 fallback add nahi honge.
 */
export function parseMedicinesFromText(rawText, catalog = MEDICINE_PRICE_CATALOG) {
  const text = String(rawText || "").trim();
  if (!text) {
    extractedMedicines = [];
    return [];
  }

  const cleanedText = text
    .replace(/[^a-zA-Z0-9\s.+\-()/]/g, " ")
    .replace(/\s+/g, " ")
    .toLowerCase();

  const lines = text
    .split(/\r?\n|,|;/)
    .map((line) => line.replace(/[^a-zA-Z0-9\s.+\-()/]/g, " ").replace(/\s+/g, " ").trim())
    .filter(Boolean);

  const matched = [];
  const seenNames = new Set();

  for (const item of catalog) {
    const isPresent = item.aliases.some((alias) => {
      const escaped = alias.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const regex = new RegExp(`(?:^|\\b|\\s)${escaped}(?:$|\\b|\\s)`, "i");
      return regex.test(cleanedText);
    });

    if (isPresent && !seenNames.has(item.name)) {
      seenNames.add(item.name);

      const matchingLine =
        lines.find((l) =>
          item.aliases.some((alias) => l.toLowerCase().includes(alias.toLowerCase()))
        ) || "";
      const qtyMatch = matchingLine.match(/(?:x|qty[:\s]*|strip[s]?[:\s]*|tab[s]?[:\s]*)\s*(\d+)/i);
      const qty = qtyMatch ? Math.max(1, Number(qtyMatch[1])) : 1;
      const unitPrice = Number(item.unitPrice || 0);

      matched.push({
        id: `med_${matched.length + 1}_${Date.now()}`,
        name: item.name,
        qty,
        unitPrice,
        totalPrice: unitPrice * qty,
        unit: item.unit || "strip",
        selected: true
      });
    }
  }

  extractedMedicines = matched;
  return matched;
}

/**
 * Ek step mein photo ya PDF se dawaiyan extract karke unka price aur total calculate karta hai
 */
export async function processPrescriptionMedicines(file = selectedFile, fallbackText = "") {
  const extractedText = await extractTextFromPrescription(file);
  const combinedText = [extractedText, fallbackText].filter(Boolean).join("\n");
  const medicines = parseMedicinesFromText(combinedText);
  return {
    extractedText,
    medicines,
    summary: calculateMedicinesTotal(medicines)
  };
}

/**
 * Selected dawaiyon ka total bill calculate karta hai
 */
export function calculateMedicinesTotal(medicines = extractedMedicines) {
  const selectedItems = (medicines || []).filter((m) => m.selected !== false);
  const totalAmount = selectedItems.reduce(
    (sum, item) => sum + Number(item.unitPrice || 0) * Number(item.qty || 1),
    0
  );

  return {
    items: selectedItems,
    itemCount: selectedItems.length,
    totalAmount
  };
}

/**
 * Owner dashboard ko bhejne ke liye formatted order payload banata hai
 */
export function buildOwnerOrderPayload({
  tokenNumber,
  patientName = "Patient",
  patientPhone = "",
  medicines = extractedMedicines
} = {}) {
  const { items, itemCount, totalAmount } = calculateMedicinesTotal(medicines);

  const formattedTextList = items
    .map(
      (item, idx) =>
        `${idx + 1}. ${item.name} x${item.qty} (${item.unit || "strip"}) — ₹${item.unitPrice * item.qty}`
    )
    .join("\n");

  return {
    tokenNumber: tokenNumber || `MQ-${Math.floor(100 + Math.random() * 900)}`,
    patientName,
    patientPhone,
    prescriptionFileName: selectedFile?.name || "",
    medicines: items,
    medicineCount: itemCount,
    totalAmount,
    formattedMedicineText: formattedTextList || "Prescription attached (manual review)",
    createdAt: new Date().toISOString()
  };
}

/**
 * Token Slip / Parchi par print ya render karne ke liye text aur HTML dono banata hai
 */
export function formatTokenSlipWithMedicines({
  tokenNumber,
  patientName = "Patient",
  patientPhone = "",
  medicines = extractedMedicines
} = {}) {
  const payload = buildOwnerOrderPayload({
    tokenNumber,
    patientName,
    patientPhone,
    medicines
  });

  const slipText = [
    `=== MEDIQUEUE DIGITAL TOKEN SLIP ===`,
    `Token No : ${payload.tokenNumber}`,
    `Patient  : ${payload.patientName}${payload.patientPhone ? ` (${payload.patientPhone})` : ""}`,
    `------------------------------------`,
    `Medicines:`,
    payload.formattedMedicineText,
    `------------------------------------`,
    `Estimated Total: ₹${payload.totalAmount}`,
    `====================================`
  ].join("\n");

  const rowsHtml = payload.medicines.length
    ? payload.medicines
        .map(
          (item, i) => `
          <tr>
            <td style="padding:4px 6px;border-bottom:1px solid #e2e8f0;">${i + 1}. ${item.name}</td>
            <td style="padding:4px 6px;border-bottom:1px solid #e2e8f0;text-align:center;">${item.qty}</td>
            <td style="padding:4px 6px;border-bottom:1px solid #e2e8f0;text-align:right;">₹${item.unitPrice * item.qty}</td>
          </tr>`
        )
        .join("")
    : `<tr><td colspan="3" style="padding:6px;color:#64748b;">No auto-detected medicines (Prescription attached)</td></tr>`;

  const slipHtml = `
    <div class="mq-token-slip" style="border:1px dashed #0f172a;border-radius:10px;padding:12px;background:#fff;font-family:sans-serif;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
        <strong>MediQueue Token Slip</strong>
        <span style="font-weight:700;font-size:16px;">${payload.tokenNumber}</span>
      </div>
      <div style="font-size:12px;color:#475569;margin-bottom:8px;">
        Patient: ${payload.patientName} ${payload.patientPhone ? `| ${payload.patientPhone}` : ""}
      </div>
      <table style="width:100%;border-collapse:collapse;font-size:13px;margin-bottom:8px;">
        <thead>
          <tr style="background:#f8fafc;">
            <th style="text-align:left;padding:4px 6px;">Medicine</th>
            <th style="text-align:center;padding:4px 6px;">Qty</th>
            <th style="text-align:right;padding:4px 6px;">Price</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
      <div style="text-align:right;font-weight:700;font-size:14px;">
        Estimated Total: ₹${payload.totalAmount}
      </div>
    </div>
  `;

  return {
    ...payload,
    slipText,
    slipHtml
  };
}
