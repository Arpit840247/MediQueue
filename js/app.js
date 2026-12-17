// js/app.js
// Main MediQueue Application Orchestrator with Google Sign-In, OTP, Queue, Estimate & Authenticity Proof
import { APP_CONFIG, FIREBASE_CONFIG, TOKEN_STATUSES, AUTH_MODE } from "./config.js";
import { MEDICINE_CATALOG, MEDICINE_CATEGORIES, resolveSelectedMedicines } from "./medicine-service.js";
import { sanitizeText, validateTokenPayload } from "./validation.js";
import {
  MEDICINE_PRICE_CATALOG,
  attachPrescriptionFile,
  clearPrescriptionAttachment,
  getSelectedPrescriptionFile,
  startRearCamera,
  captureCanvasPhoto,
  stopCameraStream,
  processPrescriptionMedicines,
  buildOwnerOrderPayload
} from "./prescription-service.js";
import { sendOtp, verifyOtp, logout, watchUser, watchOrders, createOrder, updateOrder, googleLogin, db, fs, prescriptionUrl, configured } from "./cloud.js";
import {
  renderConnectionIndicator,
  showToastNotification,
  renderAnalyticsCards,
  renderMedicineCatalogList,
  renderHomeDeliveryPanel,
  renderLiveQueueTable
} from "./ui.js";

const STORE_OWNER_INFO = {
  storeName: APP_CONFIG.appName || "MediQueue Smart Pharmacy",
  ownerName: "Authorized Pharmacy Desk",
  projectId: FIREBASE_CONFIG.projectId || "mediqueue-local"
};

const state = {
  user: null,
  selectedMedicineIds: [],
  extractedMedicines: [],
  activeCategory: "All",
  medicineSearchQuery: "",
  queueFilter: "active",
  queueSearchQuery: "",
  counterUnlocked: false,
  activeCounter: "Counter-1",
  tokens: []
};

function createDigitalProofCode(rawInput) {
  // Lightweight deterministic digest for token authenticity reference
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  const str = String(rawInput || "");
  for (let i = 0; i < str.length; i += 1) {
    const ch = str.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 = (Math.imul(h2, 31) + ch) >>> 0;
  }
  const part1 = (h1 >>> 0).toString(16).toUpperCase().padStart(8, "0");
  const part2 = (h2 >>> 0).toString(16).toUpperCase().padStart(8, "0");
  return `MQSIG-${part1.slice(0, 4)}-${part2.slice(0, 4)}`;
}

function loadInitialState() {
  // Purana demo data (phone numbers samet) browser se hata dein
  try {
    Object.values(APP_CONFIG.storageKeys).forEach((k) => localStorage.removeItem(k));
  } catch (_) {}
}

function updateClock() {
  const clockEl = document.getElementById("liveHeaderClock");
  if (clockEl) {
    clockEl.textContent = new Date().toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit"
    });
  }
}

function renderAuthUI() {
  const u = state.user;
  const header = document.getElementById("authStatusHeader");
  if (header) header.textContent = u ? `${u.name || "User"}${u.phone ? ` (${u.phone})` : ""}${u.isStaff ? " • Staff" : ""}` : "Login nahin hai";
  document.getElementById("googleLoginBtn")?.addEventListener("click", () => {
    googleLogin().catch((err) => showToastNotification(err.message, "error"));
  });

  document.getElementById("logoutBtn")?.classList.toggle("hidden", !u);
  document.getElementById("phoneVerifiedBadge")?.classList.toggle("hidden", !u?.phone);
  document.getElementById("googleLoginBtn")?.classList.toggle("hidden", Boolean(u) || AUTH_MODE !== "google");
  document.getElementById("sendOtpBtn")?.classList.toggle("hidden", AUTH_MODE !== "phone");
  const phone = document.getElementById("patientPhoneInput");
  if (phone && u?.phone) phone.value = u.phone.slice(-10);
  const name = document.getElementById("patientNameInput");
  if (name && u?.name && !name.value) name.value = u.name;
  const info = document.getElementById("staffInfo");
  if (info) info.textContent = !u ? "Staff pehle login karein." : u.isStaff ? "Staff access chalu hai." : `Staff access nahin hai. Admin ko yeh UID dein: ${u.uid}`;
}

let stopOrders = null;
function onUserChange(user) {
  stopOrders?.();
  stopOrders = null;
  state.user = user;
  state.tokens = [];
  state.counterUnlocked = Boolean(user?.isStaff);
  renderAuthUI();
  syncCounterConsoleUI();
  refreshQueueDashboard();
  if (user) {
    fs.getDoc(fs.doc(db, "settings", "catalog"))
      .then((s) => s.data()?.items && MEDICINE_PRICE_CATALOG.splice(0, Infinity, ...s.data().items))
      .catch(() => {});
    stopOrders = watchOrders(user, (list) => {
      state.tokens = list;
      refreshQueueDashboard();
    }, () => showToastNotification("Orders load nahin hue. Internet aur Firestore rules check karein.", "error"));
  }
}

function saveOrder(id, patch) {
  updateOrder(id, patch)
    .then(() => showToastNotification("Status update ho gaya.", "success"))
    .catch(() => showToastNotification("Update save nahin hua.", "error"));
}

function renderCategoryTabs() {
  const tabsHost = document.getElementById("medicineCategoryTabs");
  if (!tabsHost) return;

  tabsHost.innerHTML = MEDICINE_CATEGORIES.map((cat) => {
    const active = state.activeCategory === cat;
    return `
      <button
        type="button"
        data-med-cat="${cat}"
        class="px-2.5 py-1 rounded-lg text-xs font-bold border transition ${
          active
            ? "bg-[#0f4c81] text-white border-[#0f4c81]"
            : "bg-white text-slate-700 border-slate-200 hover:border-teal-500"
        }"
      >${cat}</button>
    `;
  }).join("");
}

function getFilteredMedicines() {
  const q = state.medicineSearchQuery.trim().toLowerCase();
  return MEDICINE_CATALOG.filter((med) => {
    const matchesCat = state.activeCategory === "All" || med.category === state.activeCategory;
    const matchesQuery =
      !q ||
      med.name.toLowerCase().includes(q) ||
      med.category.toLowerCase().includes(q);
    return matchesCat && matchesQuery;
  });
}

function computeEstimateSummary() {
  const resolved = resolveSelectedMedicines(state.selectedMedicineIds);
  const catalogMin = resolved.reduce((acc, item) => acc + Number(item.minPrice || 0), 0);
  const catalogMax = resolved.reduce((acc, item) => acc + Number(item.maxPrice || 0), 0);

  const extractedMin = state.extractedMedicines.reduce(
    (acc, item) => acc + Number(item.unitPrice || 0) * Number(item.qty || 1),
    0
  );
  const extractedMax = extractedMin;

  const minSum = catalogMin + extractedMin;
  const maxSum = catalogMax + extractedMax;

  const countEl = document.getElementById("selectedMedicineCount");
  const estEl = document.getElementById("estimatedBillRange");

  if (countEl) {
    countEl.textContent = `${resolved.length + state.extractedMedicines.length} medicine(s) selected`;
  }
  if (estEl) {
    estEl.textContent = `₹${minSum} – ₹${maxSum}`;
  }

  return { resolved, extracted: state.extractedMedicines, minimum: minSum, maximum: maxSum };
}

function renderExtractedMedicinesUI() {
  const box = document.getElementById("extractedMedicinesBox");
  const listEl = document.getElementById("extractedMedicinesList");
  const totalEl = document.getElementById("extractedMedicinesTotal");
  const textArea = document.getElementById("ownerFormattedMedicinesText");
  if (!box || !listEl || !totalEl || !textArea) return;

  if (!state.extractedMedicines.length) {
    box.classList.add("hidden");
    listEl.innerHTML = "";
    totalEl.textContent = "₹0";
    textArea.value = "";
    return;
  }

  const orderPreview = buildOwnerOrderPayload({
    patientName: sanitizeText(document.getElementById("patientNameInput")?.value || "Patient", 80),
    patientPhone: sanitizeText(document.getElementById("patientPhoneInput")?.value || "", 20),
    medicines: state.extractedMedicines
  });

  listEl.innerHTML = state.extractedMedicines
    .map(
      (m) =>
        `<div class="flex justify-between"><span>• ${m.name} (x${m.qty})</span><strong>₹${m.unitPrice * m.qty}</strong></div>`
    )
    .join("");
  totalEl.textContent = `₹${orderPreview.totalAmount}`;
  textArea.value = orderPreview.formattedMedicineText;
  box.classList.remove("hidden");
}

async function handlePrescriptionExtraction(file) {
  const box = document.getElementById("rxTextInput");
  const buttons = ["generateNormalTokenBtn", "generateEmergencyTokenBtn"].map((i) => document.getElementById(i));
  buttons.forEach((b) => b && (b.disabled = true));
  if (box) { box.value = ""; box.placeholder = "Parchi padhi ja rahi hai, rukiye..."; }
  try {
    const result = await processPrescriptionMedicines(file);
    state.extractedMedicines = result.medicines || [];
    if (box) box.value = String(result.extractedText || "").split("\n").map((l) => l.trim()).filter((l) => /[a-z]{3}/i.test(l)).join("\n").slice(0, 1500);
  } catch (_) {
    state.extractedMedicines = [];
  }
  if (box) box.placeholder = "Padha nahin gaya to dawaiyon ke naam yahan likhein (har line mein ek)";
  buttons.forEach((b) => b && (b.disabled = false));
  renderExtractedMedicinesUI();
  computeEstimateSummary();
}

function refreshCatalogUI() {
  renderCategoryTabs();
  renderMedicineCatalogList(getFilteredMedicines(), state.selectedMedicineIds);
  computeEstimateSummary();
}

function computeQueueMetrics(tokens) {
  const list = Array.isArray(tokens) ? tokens : [];
  const stats = {
    total: list.length,
    waiting: 0,
    preparing: 0,
    ready: 0,
    completed: 0,
    cancelled: 0,
    emergency: 0,
    homeDeliveries: 0
  };

  for (const t of list) {
    if (t.status === TOKEN_STATUSES.WAITING) stats.waiting += 1;
    else if (t.status === TOKEN_STATUSES.PREPARING) stats.preparing += 1;
    else if (t.status === TOKEN_STATUSES.READY) stats.ready += 1;
    else if (t.status === TOKEN_STATUSES.COMPLETED) stats.completed += 1;
    else if (t.status === TOKEN_STATUSES.CANCELLED) stats.cancelled += 1;

    if (t.priority === "emergency") stats.emergency += 1;
    if (t.collectionMode === "delivery") stats.homeDeliveries += 1;
  }

  const activeList = list
    .filter((t) =>
      [TOKEN_STATUSES.WAITING, TOKEN_STATUSES.PREPARING, TOKEN_STATUSES.READY].includes(t.status)
    )
    .sort((a, b) => {
      if (a.priority === "emergency" && b.priority !== "emergency") return -1;
      if (a.priority !== "emergency" && b.priority === "emergency") return 1;
      return (a.createdAtMs || 0) - (b.createdAtMs || 0);
    });

  const positionMap = new Map();
  activeList.forEach((tok, idx) => {
    const pos = idx + 1;
    positionMap.set(tok.tokenId, {
      position: pos,
      approxWaitMinutes: idx * APP_CONFIG.avgServiceMinutesPerPatient
    });
  });

  return { stats, positionMap, activeList };
}

function getFilteredQueueTokens(activeList) {
  const q = state.queueSearchQuery.trim().toLowerCase();
  const base =
    state.queueFilter === "emergency"
      ? state.tokens.filter((t) => t.priority === "emergency")
      : state.queueFilter === "completed"
      ? state.tokens.filter((t) => t.status === TOKEN_STATUSES.COMPLETED)
      : state.queueFilter === "cancelled"
      ? state.tokens.filter((t) => t.status === TOKEN_STATUSES.CANCELLED)
      : activeList;

  if (!q) return base;
  return base.filter((t) => {
    return (
      String(t.tokenCode || "").toLowerCase().includes(q) ||
      String(t.patientName || "").toLowerCase().includes(q) ||
      String(t.phoneNumber || "").toLowerCase().includes(q)
    );
  });
}

function renderNowServingBanner(activeList) {
  const banner = document.getElementById("nowServingSummary");
  if (!banner) return;

  const current =
    activeList.find((t) => t.status === TOKEN_STATUSES.PREPARING) || activeList[0] || null;
  if (!current) {
    banner.textContent = `Queue ready • ${APP_CONFIG.appName} (${FIREBASE_CONFIG.projectId}) active`;
    return;
  }
  banner.textContent = `Active Token: ${current.tokenCode} • ${current.patientName} (${String(
    current.status || ""
  ).toUpperCase()})`;
}

function syncCounterConsoleUI() {
  const badge = document.getElementById("counterLockBadge");
  const controls = document.getElementById("counterUnlockedControls");
  const counterSelect = document.getElementById("activeCounterSelect");

  if (badge) {
    badge.textContent = state.counterUnlocked ? `Unlocked (${state.activeCounter})` : "Console Locked";
    badge.className = state.counterUnlocked
      ? "px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-300"
      : "px-3 py-1 rounded-full text-xs font-bold bg-slate-200 text-slate-800";
  }

  if (controls) {
    controls.classList.toggle("hidden", !state.counterUnlocked);
  }

  if (counterSelect && state.activeCounter) {
    counterSelect.value = state.activeCounter;
  }

}

function refreshQueueDashboard() {
  const { stats, positionMap, activeList } = computeQueueMetrics(state.tokens);
  renderAnalyticsCards(stats);
  renderNowServingBanner(activeList);

  const visibleTokens = getFilteredQueueTokens(activeList);
  renderLiveQueueTable({
    tokens: visibleTokens,
    positionMap: state.user?.isStaff ? positionMap : new Map(),
    counterUnlocked: state.counterUnlocked
  });

  const deliveryTokens = state.tokens.filter((t) => t.collectionMode === "delivery");
  renderHomeDeliveryPanel(deliveryTokens, state.counterUnlocked);
}

function openTokenModal(tokenRecord, approxWaitMinutes) {
  const modal = document.getElementById("tokenGeneratedModal");
  if (!modal) return;

  const headingEl = document.getElementById("modalTokenHeading");
  const subLabelEl = document.getElementById("modalTokenSubLabel");
  const numEl = document.getElementById("modalTokenNumber");
  const prioEl = document.getElementById("modalTokenPriorityBadge");
  const nameEl = document.getElementById("modalPatientName");
  const modeEl = document.getElementById("modalCollectionMode");
  const waitEl = document.getElementById("modalWaitTime");
  const timeEl = document.getElementById("modalGeneratedTime");
  const medsEl = document.getElementById("modalTokenMedicines");

  const minAmt = Number(tokenRecord.estimatedBill?.minimum || 0);
  const maxAmt = Number(tokenRecord.estimatedBill?.maximum || 0);
  const proofCode = tokenRecord.authenticityProof?.proofCode || "";
  const storeLabel = tokenRecord.authenticityProof?.storeName || STORE_OWNER_INFO.storeName;

  if (headingEl) headingEl.textContent = "TOKEN GENERATED";
  if (subLabelEl) subLabelEl.textContent = "YOUR TOKEN NUMBER IS";
  if (numEl) numEl.textContent = tokenRecord.tokenCode;
  if (prioEl) {
    prioEl.textContent = tokenRecord.priority === "emergency" ? "EMERGENCY TOKEN" : "NORMAL TOKEN";
  }
  if (nameEl) {
    nameEl.textContent = `${tokenRecord.patientName} • Approx: ₹${minAmt} – ₹${maxAmt}`;
  }
  if (modeEl) {
    modeEl.textContent =
      tokenRecord.collectionMode === "delivery" ? "HOME DELIVERY" : "COUNTER PICKUP";
  }
  if (waitEl) {
    const waitText =
      tokenRecord.priority === "emergency"
        ? "Priority Fast-Track (~2 min)"
        : `~${approxWaitMinutes} min`;
    waitEl.textContent = `${waitText} | ${storeLabel}`;
  }
  if (timeEl) {
    const timeStr = new Date(tokenRecord.createdAtMs).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit"
    });
    timeEl.textContent = proofCode ? `${timeStr} • Proof: ${proofCode}` : timeStr;
  }
  if (medsEl) {
    const rxLines = (tokenRecord.ownerOrder?.medicines || []).map(
      (m) => `• ${m.name} x${m.qty} — ₹${m.unitPrice * m.qty}`
    );
    const catLines = (tokenRecord.medicines || []).map(
      (m) => `• ${m.name} — ₹${m.minPrice}–₹${m.maxPrice}`
    );
    const allLines = [...rxLines, ...catLines];
    const parts = [];
    if (tokenRecord.rxText) parts.push(`Parchi (chemist jaanchega):\n${tokenRecord.rxText}`);
    if (allLines.length) parts.push(`Price wali dawaiyan:\n${allLines.join("\n")}`);
    medsEl.textContent = parts.join("\n\n") || "Medicines: None selected";
  }

  modal.classList.remove("hidden");
}

function resetPatientForm() {
  const nameInput = document.getElementById("patientNameInput");
  const phoneInput = document.getElementById("patientPhoneInput");
  const modeSelect = document.getElementById("collectionModeSelect");
  const streetInput = document.getElementById("deliveryStreetInput");
  const landmarkInput = document.getElementById("deliveryLandmarkInput");
  const notesInput = document.getElementById("deliveryNotesInput");
  const deliveryBox = document.getElementById("deliveryAddressFields");
  const previewCard = document.getElementById("prescriptionPreviewCard");
  const otpHintEl = document.getElementById("otpDemoHint");

  if (nameInput && !state.user) nameInput.value = "";
  if (phoneInput) phoneInput.value = "";
  if (modeSelect) modeSelect.value = "pickup";
  if (streetInput) streetInput.value = "";
  if (landmarkInput) landmarkInput.value = "";
  if (notesInput) notesInput.value = "";
  if (deliveryBox) deliveryBox.classList.add("hidden");
  if (previewCard) previewCard.classList.add("hidden");
  if (otpHintEl) otpHintEl.textContent = "";

  stopCameraStream(document.getElementById("cameraStreamVideo"));
  const camPanel = document.getElementById("cameraPreviewPanel");
  if (camPanel) camPanel.classList.add("hidden");

  clearPrescriptionAttachment();
  state.extractedMedicines = [];
  renderExtractedMedicinesUI();
  const rxBox = document.getElementById("rxTextInput");
  if (rxBox) rxBox.value = "";
  state.selectedMedicineIds = [];
  renderAuthUI();
  refreshCatalogUI();
}

async function handleGenerateToken(priority = "normal") {
  const patientName = document.getElementById("patientNameInput")?.value || "";
  const phoneNumber = document.getElementById("patientPhoneInput")?.value || "";
  const collectionMode = document.getElementById("collectionModeSelect")?.value || "pickup";
  const deliveryAddress = {
    street: sanitizeText(document.getElementById("deliveryStreetInput")?.value || "", 180),
    landmark: sanitizeText(document.getElementById("deliveryLandmarkInput")?.value || "", 100),
    notes: sanitizeText(document.getElementById("deliveryNotesInput")?.value || "", 160)
  };

  if (!state.user) {
    showToastNotification("Token ke liye pehle login karein.", "error");
    return;
  }

  const check = validateTokenPayload({
    uid: state.user?.uid,
    patientName,
    phoneNumber: state.user.phone || phoneNumber,
    collectionMode,
    deliveryAddress,
    priority
  });

  if (!check.valid) {
    showToastNotification(check.errors[0] || "Please check all required fields.", "error");
    return;
  }

  const estimate = computeEstimateSummary();
  const attachedFile = getSelectedPrescriptionFile();
  const createdAtMs = Date.now();
  const cleanPatientName = sanitizeText(patientName, 80);

  const proofCode = createDigitalProofCode(
    `${state.user.uid}|${cleanPatientName}|${check.normalizedPhone}|${createdAtMs}|${STORE_OWNER_INFO.projectId}`
  );

  const ownerOrder = buildOwnerOrderPayload({
    tokenNumber: "PENDING",
    patientName: cleanPatientName,
    patientPhone: check.normalizedPhone,
    medicines: state.extractedMedicines
  });

  const newToken = {
    uid: state.user.uid,
    patientName: cleanPatientName,
    phoneNumber: check.normalizedPhone,
    collectionMode,
    deliveryAddress: collectionMode === "delivery" ? deliveryAddress : null,
    deliveryStatus: collectionMode === "delivery" ? "pending" : null,
    priority,
    status: TOKEN_STATUSES.WAITING,
    medicines: estimate.resolved.map(({ photo, ...m }) => m),
    ownerOrder,
    rxText: (document.getElementById("rxTextInput")?.value || "").replace(/[<>]/g, "").trim().slice(0, 1500),
    estimatedBill: {
      minimum: estimate.minimum,
      maximum: estimate.maximum,
      currency: "INR",
      isApproximate: true
    },
    authenticityProof: {
      storeName: STORE_OWNER_INFO.storeName,
      ownerName: STORE_OWNER_INFO.ownerName,
      projectId: STORE_OWNER_INFO.projectId,
      proofCode,
      issuedAtMs: createdAtMs
    },
    prescription: {
      exists: Boolean(attachedFile),
      fileName: attachedFile ? attachedFile.fileName : null
    },
    createdAtMs
  };

  const buttons = ["generateNormalTokenBtn", "generateEmergencyTokenBtn"].map((i) => document.getElementById(i));
  buttons.forEach((b) => b && (b.disabled = true));
  try {
    if (!navigator.onLine) throw new Error("offline");
    const saved = await createOrder(newToken, attachedFile);
    saved.ownerOrder.tokenNumber = saved.tokenCode;
    openTokenModal(saved, 0);
    const wait = document.getElementById("modalWaitTime");
    if (wait) wait.textContent = "Samay counter batayega";
    showToastNotification(`Token ${saved.tokenCode} save ho gaya.`, "success");
  } catch (err) {
    console.error(err);
    showToastNotification(err.message?.includes("chhoti") || err.message?.includes("badi") ? err.message : "Order save NAHIN hua. Internet check karke dobara try karein.", "error");
  } finally {
    buttons.forEach((b) => b && (b.disabled = false));
  }
}

function bindEvents() {
  document.getElementById("logoutBtn")?.addEventListener("click", () => {
    logout().then(resetPatientForm);
  });

  document.getElementById("sendOtpBtn")?.addEventListener("click", async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    try {
      const phone = await sendOtp(document.getElementById("patientPhoneInput")?.value || "");
      document.getElementById("otpVerificationWrapper")?.classList.remove("hidden");
      showToastNotification(`OTP ${phone} par bheja gaya.`, "info");
    } catch (err) {
      showToastNotification(err.message, "error");
    } finally {
      btn.disabled = false;
    }
  });

  document.getElementById("verifyOtpBtn")?.addEventListener("click", async () => {
    try {
      const name = sanitizeText(document.getElementById("patientNameInput")?.value || "", 80);
      if (name.length < 2) throw new Error("Pehle apna poora naam likhein.");
      const user = await verifyOtp(document.getElementById("otpCodeInput")?.value || "", name);
      document.getElementById("otpVerificationWrapper")?.classList.add("hidden");
      document.getElementById("otpCodeInput").value = "";
      if (state.user?.uid === user.uid) {
        state.user.name = name;
        renderAuthUI();
      }
      showToastNotification("Login ho gaya.", "success");
    } catch (err) {
      showToastNotification(err.message, "error");
    }
  });

  document.getElementById("collectionModeSelect")?.addEventListener("change", (e) => {
    const isDelivery = e.target.value === "delivery";
    document.getElementById("deliveryAddressFields")?.classList.toggle("hidden", !isDelivery);
  });

  const fileInput = document.getElementById("prescriptionFileInput");
  document.getElementById("uploadPrescriptionBtn")?.addEventListener("click", () => {
    fileInput?.click();
  });

  fileInput?.addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const info = attachPrescriptionFile(file);
      const card = document.getElementById("prescriptionPreviewCard");
      const thumb = document.getElementById("prescriptionThumbImg");
      const nameEl = document.getElementById("prescriptionFileName");
      const metaEl = document.getElementById("prescriptionFileMeta");

      if (nameEl) nameEl.textContent = info.fileName;
      if (metaEl) metaEl.textContent = `${info.fileSizeLabel} • ${info.fileType}`;
      if (thumb && info.isImage && info.previewUrl) {
        thumb.src = info.previewUrl;
      }
      card?.classList.remove("hidden");
      await handlePrescriptionExtraction(file);
      showToastNotification(`Attached ${info.fileName}`, "success");
    } catch (err) {
      showToastNotification(err.message || "Failed to attach file.", "error");
    }
    e.target.value = "";
  });

  document.getElementById("removeAttachmentBtn")?.addEventListener("click", () => {
    clearPrescriptionAttachment();
    state.extractedMedicines = [];
    renderExtractedMedicinesUI();
    computeEstimateSummary();
    document.getElementById("prescriptionPreviewCard")?.classList.add("hidden");
    showToastNotification("Prescription attachment removed.", "info");
  });

  const videoEl = document.getElementById("cameraStreamVideo");
  const canvasEl = document.getElementById("cameraCaptureCanvas");
  const camPanel = document.getElementById("cameraPreviewPanel");

  document.getElementById("openCameraBtn")?.addEventListener("click", async () => {
    try {
      camPanel?.classList.remove("hidden");
      await startRearCamera(videoEl);
      showToastNotification("Camera started.", "info");
    } catch (err) {
      camPanel?.classList.add("hidden");
      showToastNotification(err.message || "Unable to open camera.", "error");
    }
  });

  document.getElementById("capturePhotoBtn")?.addEventListener("click", async () => {
    try {
      const info = await captureCanvasPhoto(videoEl, canvasEl);
      camPanel?.classList.add("hidden");
      const card = document.getElementById("prescriptionPreviewCard");
      const thumb = document.getElementById("prescriptionThumbImg");
      const nameEl = document.getElementById("prescriptionFileName");
      const metaEl = document.getElementById("prescriptionFileMeta");

      if (nameEl) nameEl.textContent = info.fileName;
      if (metaEl) metaEl.textContent = `${info.fileSizeLabel} • Captured Photo`;
      if (thumb && info.previewUrl) {
        thumb.src = info.previewUrl;
      }
      card?.classList.remove("hidden");
      await handlePrescriptionExtraction(getSelectedPrescriptionFile());
      showToastNotification("Prescription photo captured.", "success");
    } catch (err) {
      showToastNotification(err.message || "Capture failed.", "error");
    }
  });

  document.getElementById("stopCameraBtn")?.addEventListener("click", () => {
    stopCameraStream(videoEl);
    camPanel?.classList.add("hidden");
  });

  document.getElementById("medicineSearchInput")?.addEventListener("input", (e) => {
    state.medicineSearchQuery = e.target.value || "";
    refreshCatalogUI();
  });

  document.getElementById("medicineCategoryTabs")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-med-cat]");
    if (!btn) return;
    state.activeCategory = btn.getAttribute("data-med-cat") || "All";
    refreshCatalogUI();
  });

  document.getElementById("medicineCatalogGrid")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-med-toggle]");
    if (!btn) return;
    const medId = btn.getAttribute("data-med-toggle");
    if (!medId) return;

    if (state.selectedMedicineIds.includes(medId)) {
      state.selectedMedicineIds = state.selectedMedicineIds.filter((id) => id !== medId);
    } else {
      state.selectedMedicineIds.push(medId);
    }
    refreshCatalogUI();
  });

  document.getElementById("generateNormalTokenBtn")?.addEventListener("click", () => {
    handleGenerateToken("normal");
  });

  document.getElementById("generateEmergencyTokenBtn")?.addEventListener("click", () => {
    handleGenerateToken("emergency");
  });

  document.getElementById("resetFormBtn")?.addEventListener("click", () => {
    resetPatientForm();
    showToastNotification("Form cleared.", "info");
  });

  document.getElementById("closeTokenModalBtn")?.addEventListener("click", () => {
    document.getElementById("tokenGeneratedModal")?.classList.add("hidden");
  });

  document.getElementById("tokenGeneratedModal")?.addEventListener("click", (e) => {
    if (e.target.id === "tokenGeneratedModal") {
      e.currentTarget.classList.add("hidden");
    }
  });

  document.getElementById("lockCounterBtn")?.addEventListener("click", () => {
    state.counterUnlocked = !state.counterUnlocked && Boolean(state.user?.isStaff);
    syncCounterConsoleUI();
    refreshQueueDashboard();
  });

  document.addEventListener("click", async (e) => {
    const link = e.target.closest("[data-rx]");
    if (!link) return;
    const tab = window.open("", "_blank");
    try {
      tab.location = await prescriptionUrl(link.getAttribute("data-rx"));
    } catch (_) {
      tab?.close();
      showToastNotification("Prescription open nahin hui.", "error");
    }
  });

  document.getElementById("activeCounterSelect")?.addEventListener("change", (e) => {
    state.activeCounter = e.target.value || "Counter-1";
    syncCounterConsoleUI();
  });

  document.getElementById("callNextWaitingBtn")?.addEventListener("click", () => {
    if (!state.counterUnlocked) {
      showToastNotification("Unlock counter console first.", "warning");
      return;
    }
    const waiting = computeQueueMetrics(state.tokens).activeList.filter((t) => t.status === TOKEN_STATUSES.WAITING);
    const nextWaiting = waiting[0];
    if (!nextWaiting) {
      showToastNotification("No waiting tokens in queue.", "info");
      return;
    }
    saveOrder(nextWaiting.tokenId, { status: TOKEN_STATUSES.PREPARING, assignedCounter: state.activeCounter });
  });

  document.getElementById("queueFilterBar")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-qfilter]");
    if (!btn) return;
    state.queueFilter = btn.getAttribute("data-qfilter") || "active";

    document.querySelectorAll("#queueFilterBar [data-qfilter]").forEach((el) => {
      const isCur = el.getAttribute("data-qfilter") === state.queueFilter;
      el.className = isCur
        ? "px-3 py-1.5 rounded-lg text-xs font-semibold border bg-[#0f4c81] text-white border-[#0f4c81]"
        : "px-3 py-1.5 rounded-lg text-xs font-semibold border bg-white text-slate-700 border-slate-200";
    });

    refreshQueueDashboard();
  });

  document.getElementById("queueSearchInput")?.addEventListener("input", (e) => {
    state.queueSearchQuery = e.target.value || "";
    refreshQueueDashboard();
  });

  const handleStatusActionClick = (e) => {
    const btn = e.target.closest("[data-token-id][data-next-status]");
    if (!btn || !state.counterUnlocked) return;

    const tokenId = btn.getAttribute("data-token-id");
    const nextStatus = btn.getAttribute("data-next-status");
    const note = sanitizeText(document.getElementById("pharmacistNoteInput")?.value || "", 250);

    const target = state.tokens.find((t) => t.tokenId === tokenId);
    if (!target) return;

    saveOrder(tokenId, { status: nextStatus, assignedCounter: state.activeCounter, ...(note && { pharmacistNote: note }) });
  };

  document.getElementById("liveQueueTableBody")?.addEventListener("click", handleStatusActionClick);
  document.getElementById("liveQueueMobileCards")?.addEventListener("click", handleStatusActionClick);

  document.getElementById("homeDeliveryList")?.addEventListener("change", (e) => {
    const sel = e.target.closest("[data-delivery-token-id]");
    if (!sel || !state.counterUnlocked) return;

    const tokenId = sel.getAttribute("data-delivery-token-id");
    const target = state.tokens.find((t) => t.tokenId === tokenId);
    if (!target) return;

    saveOrder(tokenId, { deliveryStatus: sel.value });
  });
}

function initApp() {
  loadInitialState();
  updateClock();
  setInterval(updateClock, 1000);

  const net = () => renderConnectionIndicator(!navigator.onLine ? "offline_cache" : configured ? "connected" : "backend_error");
  window.addEventListener("online", net);
  window.addEventListener("offline", net);
  net();
  renderAuthUI();
  syncCounterConsoleUI();
  refreshCatalogUI();
  refreshQueueDashboard();
  bindEvents();
  watchUser(onUserChange);
}

document.addEventListener("DOMContentLoaded", initApp);
