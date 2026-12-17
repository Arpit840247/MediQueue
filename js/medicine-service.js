// js/medicine-service.js // Authoritative 32-Medicine Catalog with Photos for MediQueue Indicative Estimates

function createMedicinePhoto(bgStart, bgEnd, badgeText, glyph) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 80"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${bgStart}"/><stop offset="100%" stop-color="${bgEnd}"/></linearGradient></defs><rect width="120" height="80" rx="14" fill="url(#g)"/><circle cx="96" cy="18" r="22" fill="rgba(255,255,255,0.14)"/><text x="16" y="47" font-size="24" font-family="Arial,sans-serif">${glyph}</text><rect x="52" y="24" width="54" height="32" rx="8" fill="rgba(255,255,255,0.92)"/><text x="79" y="44" font-size="11" font-weight="800" text-anchor="middle" fill="#0f172a" font-family="Arial,sans-serif">${badgeText}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

const RAW_MEDICINES = Object.freeze([
  // Fever (4)
  {
    id: "mq_med_01",
    name: "Paracetamol 500mg (15 Tablets)",
    category: "Fever",
    minPrice: 25,
    maxPrice: 45,
    inStock: true,
    photo: createMedicinePhoto("#0284c7", "#0369a1", "500mg", "💊")
  },
  {
    id: "mq_med_02",
    name: "Paracetamol 650mg Extra (15 Tablets)",
    category: "Fever",
    minPrice: 32,
    maxPrice: 55,
    inStock: true,
    photo: createMedicinePhoto("#0ea5e9", "#0284c7", "650mg", "🌡️")
  },
  {
    id: "mq_med_03",
    name: "Pediatric Fever Suspension 120mg (60ml)",
    category: "Fever",
    minPrice: 48,
    maxPrice: 75,
    inStock: true,
    photo: createMedicinePhoto("#38bdf8", "#0369a1", "120mg/5ml", "🧴")
  },
  {
    id: "mq_med_04",
    name: "Cold & Fever Relief Caplets (10 Caps)",
    category: "Fever",
    minPrice: 40,
    maxPrice: 70,
    inStock: true,
    photo: createMedicinePhoto("#06b6d4", "#0e7490", "RELIEF", "💊")
  },

  // Pain Relief (4)
  {
    id: "mq_med_05",
    name: "Ibuprofen + Paracetamol (10 Tablets)",
    category: "Pain Relief",
    minPrice: 35,
    maxPrice: 65,
    inStock: true,
    photo: createMedicinePhoto("#e11d48", "#be123c", "PAIN-RELIEF", "💉")
  },
  {
    id: "mq_med_06",
    name: "Diclofenac Pain Relief Gel (30g)",
    category: "Pain Relief",
    minPrice: 75,
    maxPrice: 120,
    inStock: true,
    photo: createMedicinePhoto("#f43f5e", "#9f1239", "GEL 30g", "🩹")
  },
  {
    id: "mq_med_07",
    name: "Aceclofenac + Serratiopeptidase (10 Tabs)",
    category: "Pain Relief",
    minPrice: 85,
    maxPrice: 135,
    inStock: true,
    photo: createMedicinePhoto("#fb7185", "#be123c", "JOINT-CARE", "💊")
  },
  {
    id: "mq_med_08",
    name: "Hot & Cold Muscle Relief Spray (60g)",
    category: "Pain Relief",
    minPrice: 120,
    maxPrice: 185,
    inStock: true,
    photo: createMedicinePhoto("#dc2626", "#991b1b", "SPRAY", "🌬️")
  },

  // Cold & Cough (4)
  {
    id: "mq_med_09",
    name: "Cetirizine 10mg Anti-Allergy (10 Tablets)",
    category: "Cold & Cough",
    minPrice: 20,
    maxPrice: 40,
    inStock: true,
    photo: createMedicinePhoto("#0d9488", "#0f766e", "10mg", "🤧")
  },
  {
    id: "mq_med_10",
    name: "Dextromethorphan Cough Syrup (100ml)",
    category: "Cold & Cough",
    minPrice: 85,
    maxPrice: 130,
    inStock: true,
    photo: createMedicinePhoto("#14b8a6", "#115e59", "100ml", "🧪")
  },
  {
    id: "mq_med_11",
    name: "Levocetirizine + Montelukast (10 Tabs)",
    category: "Cold & Cough",
    minPrice: 95,
    maxPrice: 145,
    inStock: true,
    photo: createMedicinePhoto("#2dd4bf", "#0f766e", "ALLERGY", "💊")
  },
  {
    id: "mq_med_12",
    name: "Steam Inhalation Capsules & Nasal Drops",
    category: "Cold & Cough",
    minPrice: 55,
    maxPrice: 95,
    inStock: true,
    photo: createMedicinePhoto("#0891b2", "#155e75", "STEAM", "💨")
  },

  // Digestive Health (4)
  {
    id: "mq_med_13",
    name: "Pantoprazole DSR Gastro (15 Capsules)",
    category: "Digestive Health",
    minPrice: 110,
    maxPrice: 155,
    inStock: true,
    photo: createMedicinePhoto("#d97706", "#b45309", "DSR 40mg", "💊")
  },
  {
    id: "mq_med_14",
    name: "ORS Electrolyte Hydration Pack (5 Sachets)",
    category: "Digestive Health",
    minPrice: 95,
    maxPrice: 125,
    inStock: true,
    photo: createMedicinePhoto("#eab308", "#ca8a04", "ORS PACK", "💧")
  },
  {
    id: "mq_med_15",
    name: "Mint Antacid Relief Syrup (200ml)",
    category: "Digestive Health",
    minPrice: 80,
    maxPrice: 125,
    inStock: true,
    photo: createMedicinePhoto("#f59e0b", "#b45309", "200ml", "🌿")
  },
  {
    id: "mq_med_16",
    name: "Probiotic + Prebiotic Gut Capsules (10s)",
    category: "Digestive Health",
    minPrice: 125,
    maxPrice: 180,
    inStock: true,
    photo: createMedicinePhoto("#ea580c", "#9a3412", "GUT-CARE", "🧫")
  },

  // Vitamins (4)
  {
    id: "mq_med_17",
    name: "Vitamin D3 60K + B-Complex Strip",
    category: "Vitamins",
    minPrice: 90,
    maxPrice: 150,
    inStock: true,
    photo: createMedicinePhoto("#16a34a", "#15803d", "D3 + B12", "☀️")
  },
  {
    id: "mq_med_18",
    name: "Daily Multivitamin & Minerals (30 Tabs)",
    category: "Vitamins",
    minPrice: 140,
    maxPrice: 230,
    inStock: true,
    photo: createMedicinePhoto("#22c55e", "#166534", "MULTI-VIT", "✨")
  },
  {
    id: "mq_med_19",
    name: "Vitamin C 1000mg + Zinc Chewables (15s)",
    category: "Vitamins",
    minPrice: 65,
    maxPrice: 110,
    inStock: true,
    photo: createMedicinePhoto("#10b981", "#047857", "VIT-C+ZN", "🍊")
  },
  {
    id: "mq_med_20",
    name: "Calcium + Vitamin D3 Bone Tablets (15s)",
    category: "Vitamins",
    minPrice: 95,
    maxPrice: 155,
    inStock: true,
    photo: createMedicinePhoto("#059669", "#065f46", "CA+D3", "🦴")
  },

  // First Aid (4)
  {
    id: "mq_med_21",
    name: "Antiseptic Liquid + Sterile Bandage Kit",
    category: "First Aid",
    minPrice: 75,
    maxPrice: 120,
    inStock: true,
    photo: createMedicinePhoto("#4f46e5", "#4338ca", "FIRST-AID", "🩺")
  },
  {
    id: "mq_med_22",
    name: "Povidone Iodine Wound Solution (100ml)",
    category: "First Aid",
    minPrice: 55,
    maxPrice: 90,
    inStock: true,
    photo: createMedicinePhoto("#6366f1", "#3730a3", "IODINE", "🩹")
  },
  {
    id: "mq_med_23",
    name: "Sterile Gauze & Waterproof Band-Aids (25s)",
    category: "First Aid",
    minPrice: 45,
    maxPrice: 80,
    inStock: true,
    photo: createMedicinePhoto("#818cf8", "#312e81", "25-PACK", "⛑️")
  },
  {
    id: "mq_med_24",
    name: "Burn & Scar Soothing Ointment (20g)",
    category: "First Aid",
    minPrice: 60,
    maxPrice: 100,
    inStock: true,
    photo: createMedicinePhoto("#7c3aed", "#5b21b6", "OINTMENT", "🧴")
  },

  // General Healthcare (8)
  {
    id: "mq_med_25",
    name: "Digital Thermometer & Cotton Roll",
    category: "General Healthcare",
    minPrice: 140,
    maxPrice: 220,
    inStock: true,
    photo: createMedicinePhoto("#0f4c81", "#1e3a8a", "THERMO", "🌡️")
  },
  {
    id: "mq_med_26",
    name: "Fingertip Pulse Oximeter (SpO2 & PR)",
    category: "General Healthcare",
    minPrice: 499,
    maxPrice: 850,
    inStock: true,
    photo: createMedicinePhoto("#0369a1", "#0f4c81", "SpO2", "❤️")
  },
  {
    id: "mq_med_27",
    name: "Sanitizer Gel & 3-Ply Face Masks (10s)",
    category: "General Healthcare",
    minPrice: 90,
    maxPrice: 145,
    inStock: true,
    photo: createMedicinePhoto("#0284c7", "#1d4ed8", "HYGIENE", "😷")
  },
  {
    id: "mq_med_28",
    name: "Instant Cold & Hot Gel Compress Pack",
    category: "General Healthcare",
    minPrice: 130,
    maxPrice: 195,
    inStock: true,
    photo: createMedicinePhoto("#2563eb", "#1e40af", "HOT/COLD", "🧊")
  },
  {
    id: "mq_med_29",
    name: "Blood Glucose Test Strips & Lancets (25s)",
    category: "General Healthcare",
    minPrice: 350,
    maxPrice: 550,
    inStock: true,
    photo: createMedicinePhoto("#0f766e", "#115e59", "GLUCOSE", "🩸")
  },
  {
    id: "mq_med_30",
    name: "Saline Eye & Ear Care Drops (15ml)",
    category: "General Healthcare",
    minPrice: 50,
    maxPrice: 85,
    inStock: true,
    photo: createMedicinePhoto("#0284c7", "#0369a1", "EYE/EAR", "👁️")
  },
  {
    id: "mq_med_31",
    name: "Electrolyte Rehydration Bottle (500ml)",
    category: "General Healthcare",
    minPrice: 30,
    maxPrice: 50,
    inStock: true,
    photo: createMedicinePhoto("#0d9488", "#059669", "500ml", "🥤")
  },
  {
    id: "mq_med_32",
    name: "Crepe Bandage & Elastic Support Roll",
    category: "General Healthcare",
    minPrice: 85,
    maxPrice: 140,
    inStock: true,
    photo: createMedicinePhoto("#4f46e5", "#3730a3", "SUPPORT", "🩺")
  }
]);

export const MEDICINE_CATALOG = Object.freeze(
  RAW_MEDICINES.map((item) => Object.freeze({ ...item }))
);

export const MEDICINE_CATEGORIES = Object.freeze([
  "All",
  "Fever",
  "Pain Relief",
  "Cold & Cough",
  "Digestive Health",
  "Vitamins",
  "First Aid",
  "General Healthcare"
]);

export function getMedicineById(id) {
  if (!id) return null;
  return MEDICINE_CATALOG.find((item) => item.id === id) || null;
}

export function resolveSelectedMedicines(selectedIds = []) {
  const safeIds = Array.isArray(selectedIds) ? selectedIds : [];
  const uniqueIds = Array.from(new Set(safeIds));
  return uniqueIds
    .map((id) => getMedicineById(id))
    .filter(Boolean)
    .map((m) => ({
      id: m.id,
      name: m.name,
      category: m.category,
      minPrice: Number(m.minPrice || 0),
      maxPrice: Number(m.maxPrice || 0)
    }));
}
