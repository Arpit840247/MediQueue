// js/ui.js
// UI Rendering Utilities for MediQueue Dashboard, Queue Table, Catalog & Console
import { escapeHtml } from "./validation.js";
import { TOKEN_STATUSES, VALID_STATUS_TRANSITIONS, DELIVERY_STATUSES } from "./config.js";

export function renderConnectionIndicator(state, detail) {
  const el = document.getElementById("connectionStatusBadge");
  if (!el) return;

  const map = {
    connected: {
      label: "Firebase Connected",
      cls: "bg-emerald-50 text-emerald-700 border-emerald-200"
    },
    synchronizing: {
      label: "Synchronizing...",
      cls: "bg-sky-50 text-sky-700 border-sky-200"
    },
    offline_cache: {
      label: "Offline / Local Cache",
      cls: "bg-amber-50 text-amber-800 border-amber-200"
    },
    backend_error: {
      label: "Backend Error",
      cls: "bg-rose-50 text-rose-700 border-rose-200"
    }
  };

  const cfg = map[state] || map.synchronizing;
  el.className = `mq-badge-pulse inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold border ${cfg.cls}`;
  el.textContent = cfg.label;
  el.title = detail || cfg.label;
}

export function showToastNotification(message, variant = "info") {
  const container = document.getElementById("toastContainer");
  if (!container) return;

  const colors = {
    success: "bg-emerald-800 text-white border-emerald-700",
    error: "bg-rose-800 text-white border-rose-700",
    warning: "bg-amber-800 text-white border-amber-700",
    info: "bg-slate-900 text-white border-slate-700"
  };

  const toast = document.createElement("div");
  toast.className = `px-4 py-3 rounded-xl border shadow-lg text-sm font-medium transition-opacity duration-300 ${
    colors[variant] || colors.info
  }`;
  toast.textContent = String(message ?? "");
  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = "0";
    setTimeout(() => {
      try {
        toast.remove();
      } catch (_) {}
    }, 300);
  }, 4500);
}

export function renderAnalyticsCards(stats) {
  const safeStats = stats && typeof stats === "object" ? stats : {};
  const entries = [
    ["statTotalTokens", safeStats.total],
    ["statWaiting", safeStats.waiting],
    ["statPreparing", safeStats.preparing],
    ["statReady", safeStats.ready],
    ["statCompleted", safeStats.completed],
    ["statEmergency", safeStats.emergency],
    ["statHomeDeliveries", safeStats.homeDeliveries]
  ];

  entries.forEach(([id, val]) => {
    const el = document.getElementById(id);
    if (el) el.textContent = String(val ?? 0);
  });
}

export function renderMedicineCatalogList(medicines, selectedIds) {
  const host = document.getElementById("medicineCatalogGrid");
  if (!host) return;

  const list = Array.isArray(medicines) ? medicines : [];
  const selectedSet = new Set(Array.isArray(selectedIds) ? selectedIds : []);

  if (!list.length) {
    host.innerHTML = `<div class="col-span-full text-center py-6 text-sm text-slate-500">No medicines found in this category.</div>`;
    return;
  }

  host.innerHTML = list
    .map((med) => {
      const medId = String(med?.id ?? "");
      const isSelected = selectedSet.has(medId);
      const minPrice = Number(med?.minPrice || 0);
      const maxPrice = Number(med?.maxPrice || 0);
      const photoSrc = med?.photo || "";

      return `
        <div class="p-3 rounded-2xl border transition ${
          isSelected
            ? "border-teal-600 bg-teal-50/70 shadow-sm"
            : "border-slate-200 bg-white hover:border-sky-300 hover:shadow-sm"
        } flex flex-col justify-between gap-2.5">
          <div>
            ${
              photoSrc
                ? `<img src="${photoSrc}" alt="${escapeHtml(
                    med?.name || "Medicine"
                  )}" class="w-full h-24 object-cover rounded-xl border border-slate-100 mb-2 bg-slate-50" />`
                : ""
            }
            <div class="flex items-center justify-between gap-2">
              <span class="text-[10px] font-bold uppercase tracking-wide text-sky-800 bg-sky-50 px-2 py-0.5 rounded">${escapeHtml(
                med?.category || "General"
              )}</span>
              <span class="text-[10px] font-bold text-emerald-700">In Stock</span>
            </div>
            <h4 class="text-xs sm:text-sm font-bold text-slate-900 mt-1.5 leading-snug">${escapeHtml(
              med?.name || "Medicine"
            )}</h4>
          </div>
          <div class="flex items-center justify-between pt-2 border-t border-slate-100 gap-2">
            <span class="text-xs font-extrabold text-slate-800">₹${minPrice} – ₹${maxPrice}</span>
            <button
              type="button"
              data-med-toggle="${escapeHtml(medId)}"
              class="px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                isSelected
                  ? "bg-rose-600 text-white hover:bg-rose-700"
                  : "bg-[#0f4c81] text-white hover:bg-[#0a355c]"
              }"
            >
              ${isSelected ? "Remove" : "Select"}
            </button>
          </div>
        </div>
      `;
    })
    .join("");
}

export function renderHomeDeliveryPanel(deliveryTokens, counterUnlocked) {
  const host = document.getElementById("homeDeliveryList");
  if (!host) return;

  const list = Array.isArray(deliveryTokens) ? deliveryTokens : [];
  if (!list.length) {
    host.innerHTML = `<div class="p-4 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-xl">No active home delivery tokens yet.</div>`;
    return;
  }

  host.innerHTML = list
    .map((tok) => {
      const addr = tok.deliveryAddress?.street ? escapeHtml(tok.deliveryAddress.street) : "Address pending";
      const currentDelStatus = tok.deliveryStatus || "pending";
      return `
        <div class="p-3 rounded-xl border border-indigo-100 bg-indigo-50/40 space-y-1.5">
          <div class="flex items-center justify-between gap-2">
            <span class="text-xs font-extrabold text-indigo-950">${escapeHtml(tok.tokenCode)} • ${escapeHtml(
        tok.patientName
      )}</span>
            <span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-100 text-indigo-800 uppercase">${escapeHtml(
              currentDelStatus.replace(/_/g, " ")
            )}</span>
          </div>
          <div class="text-xs text-slate-600">${addr}</div>
          ${
            counterUnlocked
              ? `<div class="pt-1 flex items-center gap-2">
                  <select data-delivery-token-id="${escapeHtml(
                    tok.tokenId
                  )}" class="rounded-lg border border-indigo-300 bg-white px-2 py-1 text-xs font-semibold text-slate-800">
                    ${DELIVERY_STATUSES.map(
                      (st) =>
                        `<option value="${st}" ${st === currentDelStatus ? "selected" : ""}>${st.replace(
                          /_/g,
                          " "
                        )}</option>`
                    ).join("")}
                  </select>
                </div>`
              : ""
          }
        </div>
      `;
    })
    .join("");
}

function getTokenMedicinesSummary(tok) {
  const rxMeds = Array.isArray(tok?.ownerOrder?.medicines) ? tok.ownerOrder.medicines : [];
  const catMeds = Array.isArray(tok?.medicines) ? tok.medicines : [];
  const rxLabels = rxMeds.map((m) => `${m.name} x${m.qty || 1} (₹${Number(m.unitPrice || 0) * Number(m.qty || 1)})`);
  const catLabels = catMeds.map((m) => `${m.name} (₹${Number(m.minPrice || 0)}–₹${Number(m.maxPrice || 0)})`);
  const typed = String(tok?.rxText || "").split("\n").filter(Boolean);
  const all = [...typed, ...rxLabels, ...catLabels];
  return {
    totalItems: all.length,
    previewText: all.slice(0, 3).join(", ") + (all.length > 3 ? ` +${all.length - 3} more` : "")
  };
}

export function renderLiveQueueTable({ tokens, positionMap, counterUnlocked }) {
  const tbody = document.getElementById("liveQueueTableBody");
  const mobileCards = document.getElementById("liveQueueMobileCards");
  if (!tbody || !mobileCards) return;

  const list = Array.isArray(tokens) ? tokens : [];
  const safeMap = positionMap instanceof Map ? positionMap : new Map();
  const isUnlocked = Boolean(counterUnlocked);

  if (!list.length) {
    const emptyMarkup = `<tr><td colspan="9" class="py-8 text-center text-sm text-slate-500">No queue tokens match the selected filter.</td></tr>`;
    tbody.innerHTML = emptyMarkup;
    mobileCards.innerHTML = `<div class="p-6 text-center text-sm text-slate-500 border border-dashed border-slate-300 rounded-xl">No queue tokens match the selected filter.</div>`;
    return;
  }

  tbody.innerHTML = list
    .map((tok) => {
      const posInfo = safeMap.get(tok.tokenId);
      const isEmergency = tok.priority === "emergency";
      const medSummary = getTokenMedicinesSummary(tok);
      const billText = tok.estimatedBill
        ? `₹${Number(tok.estimatedBill.minimum || 0)} – ₹${Number(tok.estimatedBill.maximum || 0)}`
        : "₹0 – ₹0";
      const createdTime = tok.createdAtMs
        ? new Date(Number(tok.createdAtMs)).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
        : "--:--";

      return `
        <tr class="border-b border-slate-100 hover:bg-slate-50/80 ${isEmergency ? "bg-rose-50/40" : ""}">
          <td class="py-3 px-3 font-bold text-[#0f4c81] whitespace-nowrap">
            ${escapeHtml(tok.tokenCode)}
            ${
              isEmergency
                ? `<span class="ml-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-600 text-white">EMERGENCY</span>`
                : ""
            }
          </td>
          <td class="py-3 px-3 text-xs font-semibold text-slate-700">
            ${posInfo ? `#${posInfo.position} (~${posInfo.approxWaitMinutes}m)` : "—"}
          </td>
          <td class="py-3 px-3">
            <div class="text-sm font-semibold text-slate-900">${escapeHtml(tok.patientName)}</div>
            <div class="text-xs text-slate-500">${escapeHtml(tok.phoneNumber)}</div>
          </td>
          <td class="py-3 px-3 text-xs">
            <span class="px-2 py-0.5 rounded-md font-medium ${
              tok.collectionMode === "delivery"
                ? "bg-indigo-50 text-indigo-700"
                : "bg-slate-100 text-slate-700"
            }">
              ${tok.collectionMode === "delivery" ? "Home Delivery" : "Counter Pickup"}
            </span>
            ${
              tok.collectionMode === "delivery"
                ? `<div class="text-[11px] text-slate-500 mt-0.5">Delivery: ${escapeHtml(
                    tok.deliveryStatus || "pending"
                  )}</div>`
                : ""
            }
          </td>
          <td class="py-3 px-3 text-xs text-slate-700 max-w-[220px]">
            <div>${medSummary.totalItems} item(s)</div>
            ${
              medSummary.previewText
                ? `<div class="text-[11px] text-slate-600 truncate" title="${escapeHtml(
                    medSummary.previewText
                  )}">${escapeHtml(medSummary.previewText)}</div>`
                : ""
            }
            <div class="font-semibold text-teal-800">${billText}</div>
          </td>
          <td class="py-3 px-3 text-xs">
            ${
              tok.prescription?.exists
                ? `<button type="button" data-rx="${escapeHtml(tok.prescriptionPath || "")}" class="text-emerald-700 font-semibold underline">Dekhein</button>`
                : `<span class="text-slate-400">None</span>`
            }
          </td>
          <td class="py-3 px-3 text-xs text-slate-500 whitespace-nowrap">${createdTime}</td>
          <td class="py-3 px-3">${renderStatusPill(tok.status)}</td>
          <td class="py-3 px-3 text-right whitespace-nowrap">
            ${isUnlocked ? renderCounterActionButtons(tok) : `<span class="text-xs text-slate-400">Locked</span>`}
          </td>
        </tr>
      `;
    })
    .join("");

  mobileCards.innerHTML = list
    .map((tok) => {
      const posInfo = safeMap.get(tok.tokenId);
      const isEmergency = tok.priority === "emergency";
      const medSummary = getTokenMedicinesSummary(tok);
      const billText = tok.estimatedBill
        ? `₹${Number(tok.estimatedBill.minimum || 0)} – ₹${Number(tok.estimatedBill.maximum || 0)}`
        : "₹0 – ₹0";
      return `
        <div class="p-4 rounded-xl border ${
          isEmergency ? "border-rose-300 bg-rose-50/40" : "border-slate-200 bg-white"
        } space-y-2.5">
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-2">
              <span class="font-bold text-base text-[#0f4c81]">${escapeHtml(tok.tokenCode)}</span>
              ${
                isEmergency
                  ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-600 text-white">EMERGENCY</span>`
                  : ""
              }
            </div>
            ${renderStatusPill(tok.status)}
          </div>
          <div class="text-sm font-semibold text-slate-900">${escapeHtml(tok.patientName)} • ${escapeHtml(
        tok.phoneNumber
      )}</div>
          <div class="text-xs text-slate-600 flex flex-wrap gap-x-3 gap-y-1">
            <span>Pos: ${posInfo ? `#${posInfo.position} (~${posInfo.approxWaitMinutes}m)` : "Done"}</span>
            <span>Mode: ${tok.collectionMode === "delivery" ? "Home Delivery" : "Counter Pickup"}</span>
            <span>Est: ${billText}</span>
          </div>
          ${
            medSummary.previewText
              ? `<div class="text-xs text-slate-700 bg-slate-50 px-2.5 py-1.5 rounded-lg">${escapeHtml(
                  medSummary.previewText
                )}</div>`
              : ""
          }
          ${
            isUnlocked
              ? `<div class="pt-2 border-t border-slate-100 flex flex-wrap gap-1.5">${renderCounterActionButtons(tok)}</div>`
              : ""
          }
        </div>
      `;
    })
    .join("");
}

function renderStatusPill(status) {
  const styles = {
    [TOKEN_STATUSES.WAITING]: "bg-amber-50 text-amber-800 border-amber-200",
    [TOKEN_STATUSES.PREPARING]: "bg-sky-50 text-sky-800 border-sky-200",
    [TOKEN_STATUSES.READY]: "bg-teal-50 text-teal-800 border-teal-200",
    [TOKEN_STATUSES.COMPLETED]: "bg-emerald-50 text-emerald-800 border-emerald-200",
    [TOKEN_STATUSES.CANCELLED]: "bg-slate-100 text-slate-600 border-slate-200"
  };
  return `<span class="px-2.5 py-1 rounded-full text-xs font-semibold border capitalize ${
    styles[status] || styles.waiting
  }">${escapeHtml(status || TOKEN_STATUSES.WAITING)}</span>`;
}

function renderCounterActionButtons(tok) {
  const allowedNext = VALID_STATUS_TRANSITIONS[tok.status] || [];
  if (!allowedNext.length) {
    return `<span class="text-xs text-slate-400">Finalized</span>`;
  }

  const labelMap = {
    preparing: { text: "Prepare", cls: "bg-sky-600 text-white hover:bg-sky-700" },
    ready: { text: "Ready", cls: "bg-teal-600 text-white hover:bg-teal-700" },
    completed: { text: "Complete", cls: "bg-emerald-600 text-white hover:bg-emerald-700" },
    cancelled: { text: "Cancel", cls: "bg-rose-100 text-rose-800 hover:bg-rose-200" }
  };

  return allowedNext
    .map((nextSt) => {
      const cfg = labelMap[nextSt] || { text: nextSt, cls: "bg-slate-200 text-slate-800" };
      return `<button type="button" data-token-id="${escapeHtml(tok.tokenId)}" data-next-status="${escapeHtml(
        nextSt
      )}" class="px-2.5 py-1 rounded-lg text-xs font-semibold transition ${cfg.cls}">${cfg.text}</button>`;
    })
    .join(" ");
}
