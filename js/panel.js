import { watchUser, googleLogin, logout, db, fs } from "./cloud.js";
import { MEDICINE_PRICE_CATALOG } from "./prescription-service.js";

const el = (tag, text = "", parent) => { const n = document.createElement(tag); n.textContent = text; parent?.append(n); return n; };
const button = (text, parent, run) => { el("button", text, parent).onclick = async () => { try { await run(); } catch (e) { console.error(e); alert("Kaam nahin hua: " + (e.code || e.message)); } }; };
const section = (title) => { const s = el("section", "", document.getElementById("app")); el("h2", title, s); return el("div", "", s); };
let user, stops = [];
const log = (action) => fs.addDoc(fs.collection(db, "audit"), { by: user.uid, action, at: Date.now() });
const change = async (o, patch, action) => { await fs.updateDoc(fs.doc(db, "orders", o.tokenId), { ...patch, updatedAtMs: Date.now() }); if (user.isStaff || user.isDelivery) await log(`${o.tokenCode}: ${action}`); };
const summary = (o) => `${o.tokenCode} • ${o.patientName} • ${o.status}${o.priority === "emergency" ? " • EMERGENCY" : ""}\n${new Date(o.createdAtMs).toLocaleString("en-IN")}`;
const live = (q, box, draw, empty) => stops.push(fs.onSnapshot(q, (snap) => {
  const list = snap.docs.map((d) => d.data()).sort((a, b) => b.createdAtMs - a.createdAtMs);
  box.replaceChildren();
  if (!list.length) el("p", empty, box);
  draw(list);
}, (e) => { box.textContent = "Load nahin hua: " + e.code; }));
const where = (field) => fs.query(fs.collection(db, "orders"), fs.where(field, "==", user.uid));

function myOrders() {
  const box = section("Mere token");
  live(where("uid"), box, (list) => list.forEach((o) => {
    const row = el("div", "", box); row.className = "row";
    el("div", `${summary(o)}\n${o.rxText || ""}\n${(o.ownerOrder?.medicines || []).map((m) => `${m.name} x${m.qty}`).join("\n")}\n${o.finalBill ? `Confirm bill:\n${o.finalBill.items.map((m) => `${m.name} x${m.qty} @ ₹${m.unitPrice}`).join("\n")}\nTotal: ₹${o.finalBill.total}` : `Andaazan bill: ₹${o.estimatedBill?.minimum || 0} – ₹${o.estimatedBill?.maximum || 0}`}${o.deliveryStatus ? `\nDelivery: ${o.deliveryStatus}` : ""}`, row);
    button("Parchi print / PDF", row, () => { document.querySelector(".print")?.classList.remove("print"); row.classList.add("print"); window.print(); });
    if (o.status === "waiting") button("Cancel karein", row, async () => { if (confirm("Token cancel karein?")) await change(o, { status: "cancelled" }, "cancel"); });
  }), "Abhi koi token nahin.");
}

function deliveries() {
  const box = section("Meri delivery");
  live(where("deliveryUid"), box, (list) => list.forEach((o) => {
    const row = el("div", "", box); row.className = "row";
    const a = o.deliveryAddress || {};
    el("div", `${summary(o)}\n${a.street || ""}\n${a.landmark || ""}\n${a.notes || ""}\nPhone: ${o.phoneNumber}\nDelivery: ${o.deliveryStatus}`, row);
    if (["delivered", "failed", "rejected"].includes(o.deliveryStatus)) return;
    [["accepted", "Accept"], ["rejected", "Reject"], ["picked_up", "Utha liya"], ["out_for_delivery", "Raaste mein"], ["delivered", "Pahuncha diya"]].forEach(([v, t]) => button(t, row, () => change(o, { deliveryStatus: v }, v)));
    button("Fail", row, async () => { const failReason = prompt("Delivery fail kyun hui?")?.trim(); if (failReason) await change(o, { deliveryStatus: "failed", failReason: failReason.slice(0, 200) }, "failed"); });
  }), "Koi delivery assign nahin hai.");
}

const drafts = new Map();
function billing() {
  const box = section("Bill jaanchein aur confirm karein");
  el("p", "Har line: dawai | quantity | ek ka rate. Parchi ki photo dekh kar hi confirm karein.", box.parentElement).after(box);
  live(fs.query(fs.collection(db, "orders"), fs.orderBy("createdAtMs", "desc"), fs.limit(200)), box, (list) => list.filter((o) => ["waiting", "preparing", "ready"].includes(o.status)).forEach((o) => {
    const row = el("div", "", box); row.className = "row";
    el("div", `${summary(o)}\nPatient/OCR text:\n${o.rxText || "-"}${o.finalBill ? `\nConfirm ho chuka: ₹${o.finalBill.total}` : ""}`, row);
    if (o.prescriptionPath) button("Parchi dekhein", row, async () => { const img = el("img", "", row); const snap = await fs.getDoc(fs.doc(db, "prescriptions", o.prescriptionPath)); const data = snap.data().data; if (data.startsWith("data:image/")) { img.src = data; img.style.width = "100%"; } else { img.remove(); const a = el("a", "PDF download karein", row); a.href = data; a.download = `${o.tokenCode}.pdf`; } });
    const area = el("textarea", "", row); area.rows = 4;
    area.value = drafts.get(o.tokenId) ?? (o.finalBill?.items || o.ownerOrder?.medicines || []).map((m) => `${m.name} | ${m.qty} | ${m.unitPrice}`).join("\n");
    area.oninput = () => drafts.set(o.tokenId, area.value);
    button("Bill confirm karein", row, async () => {
      const items = area.value.split("\n").filter((l) => l.trim()).map((line, i) => {
        const [name, qty, unitPrice] = line.split("|").map((x) => x.trim());
        if (!name || !(Number(qty) > 0) || !(Number(unitPrice) > 0)) throw new Error(`Line ${i + 1} galat hai`);
        return { name, qty: Number(qty), unitPrice: Number(unitPrice) };
      });
      if (!items.length) throw new Error("Kam se kam ek dawai likhein");
      const total = Math.round(items.reduce((s, m) => s + m.qty * m.unitPrice, 0) * 100) / 100;
      if (!confirm(`Total ₹${total}. Confirm karein?`)) return;
      drafts.delete(o.tokenId);
      await change(o, { finalBill: { items, total, by: user.uid, at: Date.now() } }, `bill ₹${total}`);
    });
  }), "Koi active order nahin.");
}

async function admin() {
  const team = section("Staff aur delivery boy");
  const uid = el("input", "", team); uid.placeholder = "Unka UID";
  const name = el("input", "", team); name.placeholder = "Naam";
  const role = el("select", "", team);
  [["staff", "Chemist"], ["delivery", "Delivery"]].forEach(([v, t]) => { el("option", t, role).value = v; });
  const people = el("div", "", team);
  let riders = [];
  const loadTeam = async () => {
    people.replaceChildren();
    for (const kind of ["staff", "delivery"]) {
      const snap = await fs.getDocs(fs.collection(db, kind));
      if (kind === "delivery") riders = snap.docs.map((d) => ({ id: d.id, name: d.data().name }));
      snap.docs.forEach((d) => {
        const row = el("div", `${kind}: ${d.data().name || d.id} `, people); row.className = "row";
        button("Hataayein", row, async () => { await fs.deleteDoc(fs.doc(db, kind, d.id)); await log(`remove ${kind} ${d.id}`); await loadTeam(); });
      });
    }
  };
  button("Jodein", team, async () => { const id = uid.value.trim(); if (!id || id.includes("/")) return alert("Sahi UID daalein"); await fs.setDoc(fs.doc(db, role.value, id), { name: name.value.trim() }); await log(`add ${role.value} ${id}`); uid.value = name.value = ""; await loadTeam(); });
  await loadTeam();

  const meds = section("Dawai, rate aur stock");
  el("p", "Har line: naam | rate | stock | doosre naam (comma se). Stock aapko khud badalna hoga.", meds);
  const area = el("textarea", "", meds); area.rows = 12;
  const saved = await fs.getDoc(fs.doc(db, "settings", "catalog"));
  area.value = (saved.data()?.items || MEDICINE_PRICE_CATALOG).map((m) => [m.name, m.unitPrice, m.stock ?? "", m.aliases.join(", ")].join(" | ")).join("\n");
  button("Rate save karein", meds, async () => {
    const items = area.value.split("\n").filter((l) => l.trim()).map((line, i) => {
      const [n, price, stock = "", aliases = ""] = line.split("|").map((x) => x.trim());
      if (!n || !(Number(price) > 0)) throw new Error(`Line ${i + 1} mein naam ya rate galat hai`);
      return { name: n, unitPrice: Number(price), stock: stock === "" ? null : Number(stock), aliases: (aliases || n).split(",").map((x) => x.trim().toLowerCase()).filter(Boolean), unit: "strip" };
    });
    await fs.setDoc(fs.doc(db, "settings", "catalog"), { items });
    await log("catalog update");
    alert("Save ho gaya");
  });

  const report = section("Report (aakhri 1000 order)");
  const orders = section("Delivery assign karein");
  live(fs.query(fs.collection(db, "orders"), fs.orderBy("createdAtMs", "desc"), fs.limit(1000)), orders, (list) => {
    report.replaceChildren();
    const now = new Date();
    [["Aaj", (d) => d.toDateString() === now.toDateString()], ["Is mahine", (d) => d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear()]].forEach(([label, match]) => {
      const set = list.filter((o) => match(new Date(o.createdAtMs)));
      const done = set.filter((o) => o.status === "completed");
      el("p", `${label}: ${set.length} token, ${done.length} poore, ${set.filter((o) => o.priority === "emergency").length} emergency, confirm bill total ₹${done.reduce((s, o) => s + (o.finalBill?.total || 0), 0)}`, report);
    });
    list.filter((o) => o.collectionMode === "delivery" && !["completed", "cancelled"].includes(o.status) && o.deliveryStatus !== "delivered").forEach((o) => {
      const row = el("div", `${summary(o)}\nDelivery: ${o.deliveryStatus}\n`, orders); row.className = "row";
      const pick = el("select", "", row);
      el("option", "Delivery boy chunein", pick).value = "";
      riders.forEach((r) => { el("option", r.name || r.id, pick).value = r.id; });
      pick.value = o.deliveryUid || "";
      pick.onchange = () => pick.value && change(o, { deliveryUid: pick.value, deliveryStatus: "pending" }, "assign").catch((e) => alert(e.code));
    });
  }, "Koi order nahin.");

  const audit = section("Audit log (aakhri 30)");
  stops.push(fs.onSnapshot(fs.query(fs.collection(db, "audit"), fs.orderBy("at", "desc"), fs.limit(30)), (s) => { audit.replaceChildren(); s.docs.forEach((d) => el("div", `${new Date(d.data().at).toLocaleString("en-IN")} • ${d.data().action} • ${d.data().by}`, audit).className = "row"); }));
}

watchUser((u) => {
  stops.forEach((s) => s()); stops = []; user = u;
  const who = document.getElementById("who");
  who.replaceChildren(); document.getElementById("app").replaceChildren();
  if (!u) return button("Google se login karein", who, googleLogin);
  el("p", `${u.name} • UID: ${u.uid}`, who);
  button("Logout", who, logout);
  if (u.isStaff) billing();
  if (u.isAdmin) admin().catch((e) => alert("Admin panel: " + e.code));
  if (u.isDelivery) deliveries();
  myOrders();
});
