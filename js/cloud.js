// Firebase: Google/Phone login aur Firestore (free Spark plan par chalta hai)
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, RecaptchaVerifier, signInWithPhoneNumber, onAuthStateChanged, signOut, updateProfile, GoogleAuthProvider, signInWithPopup } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore, doc, getDoc, collection, query, where, orderBy, limit, onSnapshot, runTransaction, updateDoc, getDocs, setDoc, deleteDoc, addDoc } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { FIREBASE_CONFIG } from "./config.js";

export const fs = { doc, getDoc, collection, query, where, orderBy, limit, onSnapshot, updateDoc, getDocs, setDoc, deleteDoc, addDoc };
export { db };
export const configured = !String(FIREBASE_CONFIG.apiKey).startsWith("PASTE_");
let auth, db, verifier, confirmation, lastSentAt = 0;
if (configured) {
  const app = initializeApp(FIREBASE_CONFIG);
  auth = getAuth(app);
  db = getFirestore(app);
}

function need() {
  if (!configured) throw new Error("Firebase setup baaki hai: js/config.js mein apni keys daalein (SETUP.md).");
}

const MESSAGES = {
  "auth/too-many-requests": "Bahut zyada koshish hui. Kuch der baad try karein.",
  "auth/quota-exceeded": "SMS quota khatam ho gaya hai.",
  "auth/billing-not-enabled": "Firebase project par billing (Blaze plan) chalu nahin hai.",
  "auth/operation-not-allowed": "Firebase mein Phone sign-in ya India SMS region enable nahin hai.",
  "auth/unauthorized-domain": "Yeh domain Firebase Authorized domains mein nahin hai.",
  "auth/invalid-verification-code": "Galat OTP. Dobara check karein.",
  "auth/code-expired": "OTP expire ho gaya. Naya OTP mangayein."
};
const friendly = (e) => new Error(MESSAGES[e?.code] || e?.message || "Kuch gadbad ho gayi.");

export async function sendOtp(rawPhone) {
  need();
  const digits = String(rawPhone).replace(/\D/g, "").replace(/^91(?=\d{10}$)/, "");
  if (!/^[6-9]\d{9}$/.test(digits)) throw new Error("Sahi 10-digit mobile number daalein.");
  const wait = Math.ceil((lastSentAt + 60000 - Date.now()) / 1000);
  if (wait > 0) throw new Error(`Naya OTP ${wait} second baad mangayein.`);
  try {
    verifier ||= new RecaptchaVerifier(auth, "recaptcha-container", { size: "invisible" });
    confirmation = await signInWithPhoneNumber(auth, `+91${digits}`, verifier);
    lastSentAt = Date.now();
    return `+91${digits}`;
  } catch (e) {
    verifier?.clear();
    verifier = null;
    throw friendly(e);
  }
}

export async function verifyOtp(code, name) {
  if (!confirmation) throw new Error("Pehle OTP mangayein.");
  try {
    const { user } = await confirmation.confirm(String(code).trim());
    if (name) await updateProfile(user, { displayName: name });
    confirmation = null;
    return user;
  } catch (e) {
    throw friendly(e);
  }
}

export async function googleLogin() {
  need();
  try {
    return (await signInWithPopup(auth, new GoogleAuthProvider())).user;
  } catch (e) {
    throw friendly(e);
  }
}

// Photo ko chhota karke Firestore mein rakhte hain (Storage paid hai)
async function toDataUrl(file) {
  const read = (f) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(f); });
  if (file.type === "application/pdf") {
    if (file.size > 600 * 1024) throw new Error("PDF 600 KB se chhoti honi chahiye, ya photo upload karein.");
    return read(file);
  }
  const img = await createImageBitmap(file);
  const scale = Math.min(1, 1400 / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = img.width * scale;
  c.height = img.height * scale;
  c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
  for (const q of [0.8, 0.6, 0.4]) {
    const url = c.toDataURL("image/jpeg", q);
    if (url.length < 850000) return url;
  }
  throw new Error("Photo bahut badi hai. Dobara kheench kar try karein.");
}

export const logout = () => signOut(auth);

export function watchUser(callback) {
  if (!configured) return;
  onAuthStateChanged(auth, async (u) => {
    if (!u) return callback(null);
    const has = async (c) => { try { return (await getDoc(doc(db, c, u.uid))).exists(); } catch (_) { return false; } };
    const [staff, isAdmin, isDelivery] = await Promise.all([has("staff"), has("admins"), has("delivery")]);
    callback({ uid: u.uid, name: u.displayName || "", phone: u.phoneNumber || "", isStaff: staff || isAdmin, isAdmin, isDelivery });
  });
}

export function watchOrders(user, onData, onError) {
  const orders = collection(db, "orders");
  const q = user.isStaff
    ? query(orders, orderBy("createdAtMs", "desc"), limit(200))
    : query(orders, where("uid", "==", user.uid));
  return onSnapshot(q, (snap) => onData(snap.docs.map((d) => d.data()).sort((a, b) => b.createdAtMs - a.createdAtMs)), onError);
}

// Token number server par transaction se banta hai, isliye duplicate nahin hota
export async function createOrder(data, file) {
  need();
  const orderRef = doc(collection(db, "orders"));
  const rx = file ? await toDataUrl(file) : null;
  const prescriptionPath = rx ? orderRef.id : null;
  const counter = doc(db, "counters", "tokens");
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(counter);
    const n = snap.exists() ? snap.data().n + 1 : 1;
    const order = JSON.parse(JSON.stringify({ ...data, tokenId: orderRef.id, tokenCode: `MQ-${String(n).padStart(3, "0")}`, prescriptionPath }));
    tx.set(counter, { n });
    tx.set(orderRef, order);
    if (rx) tx.set(doc(db, "prescriptions", orderRef.id), { uid: data.uid, data: rx });
    return order;
  });
}

export const updateOrder = (id, patch) => updateDoc(doc(db, "orders", id), { ...patch, updatedAtMs: Date.now() });
export async function prescriptionUrl(id) {
  const snap = await getDoc(doc(db, "prescriptions", id));
  const blob = await (await fetch(snap.data().data)).blob();
  return URL.createObjectURL(blob);
}
