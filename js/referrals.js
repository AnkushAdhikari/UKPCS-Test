// js/referrals.js — Refer-to-Unlock Map Lab (Firebase Spark, no Cloud Functions)
//
// What it does, per page (auto-detected):
//   • any page   : captures ?ref=<uid> from the URL and, when a BRAND-NEW user signs in,
//                  records referrals/<newUserUid> = { referrerUid:<ref>, active:false, ... }.
//   • map.html   : shows the "Refer & Unlock" card (share link + progress x/5 + review proof),
//                  and if the owner has granted this user a key, autofills it into the unlock form.
//   • map-quiz   : when the user finishes a session, flips their OWN referrals doc active:true
//                  (the Spark-only, self-reported "did real activity" signal).
//   • admin page : owner-only approval queue — referrers who reached the target, and review proofs,
//                  each with one-click "Grant key" (mints a map_keys doc + writes grants/<uid>).
//
// Security lives in firestore.rules. Nothing here can mint a key except the owner's own session.

import { db, auth } from "./firebase.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {
  doc, getDoc, setDoc, updateDoc, addDoc, collection, query, where, getDocs, serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const OWNER_EMAIL = "pwlayers@gmail.com";
const THRESHOLD = 5;                              // invites needed for a free key
const PENDING_REF = "ukpcs_pending_ref_v1";       // localStorage: ref code seen before sign-in
const NEW_USER_WINDOW_MS = 15 * 60 * 1000;        // only count a referral if the account is brand new

/* ---------- capture ?ref=… as early as possible (survives the login redirect) ---------- */
try {
  const r = new URLSearchParams(location.search).get("ref");
  if (r && /^[A-Za-z0-9_-]{6,}$/.test(r)) localStorage.setItem(PENDING_REF, r);
} catch (_) {}

/* ---------- tiny DOM helpers ---------- */
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
function card(html) {
  const d = document.createElement("div");
  d.style.cssText = "margin:14px auto 0;max-width:460px;width:100%;box-sizing:border-box;" +
    "padding:16px 18px;border-radius:18px;background:rgba(17,24,39,.72);color:#e5e7eb;" +
    "border:1.5px solid rgba(91,99,246,.28);font:400 13px/1.5 Inter,system-ui,sans-serif;" +
    "-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);box-shadow:0 10px 30px rgba(2,6,23,.35);";
  d.innerHTML = html;
  return d;
}
function toast(msg) {
  let t = document.getElementById("refToast");
  if (!t) {
    t = document.createElement("div"); t.id = "refToast";
    t.style.cssText = "position:fixed;left:50%;bottom:22px;transform:translateX(-50%);z-index:99999;" +
      "background:#111827;color:#fff;padding:11px 16px;border-radius:12px;font:600 13px Inter,sans-serif;" +
      "box-shadow:0 12px 30px rgba(2,6,23,.5);max-width:86vw;text-align:center;opacity:0;transition:opacity .2s;";
    document.body.appendChild(t);
  }
  t.textContent = msg; t.style.opacity = "1";
  clearTimeout(t._h); t._h = setTimeout(() => { t.style.opacity = "0"; }, 2600);
}

/* ---------- data helpers ---------- */
function isNewAccount(user) {
  try {
    const t = Date.parse(user.metadata && user.metadata.creationTime);
    return Number.isFinite(t) && (Date.now() - t) < NEW_USER_WINDOW_MS;
  } catch (_) { return false; }
}

// Record "this new user was referred by <ref>" exactly once. Existing users clicking a link don't count.
async function captureReferralOnce(user) {
  let ref = "";
  try { ref = localStorage.getItem(PENDING_REF) || ""; } catch (_) {}
  if (!ref || ref === user.uid) return;
  if (!isNewAccount(user)) { try { localStorage.removeItem(PENDING_REF); } catch (_) {} return; }
  const ref0 = doc(db, "referrals", user.uid);
  try {
    if ((await getDoc(ref0)).exists()) { localStorage.removeItem(PENDING_REF); return; }
    await setDoc(ref0, {
      referrerUid: ref,
      referredUid: user.uid,
      referredEmail: user.email || "",
      active: false,
      activeAt: null,
      createdAt: serverTimestamp()
    });
    localStorage.removeItem(PENDING_REF);
  } catch (e) { /* rules may reject a self/duplicate ref; ignore silently */ }
}

// Spark activity signal: the referred user's own browser turns their flag on after finishing a session.
async function markReferralActive(user) {
  const ref0 = doc(db, "referrals", user.uid);
  try {
    const s = await getDoc(ref0);
    if (s.exists() && s.data().active !== true) {
      await updateDoc(ref0, { active: true, activeAt: serverTimestamp() });
    }
  } catch (_) {}
}

async function myReferrals(user) {
  const q = query(collection(db, "referrals"), where("referrerUid", "==", user.uid));
  const snap = await getDocs(q);
  const list = []; snap.forEach(d => list.push(d.data()));
  return list;
}

/* ================================ map.html ================================ */
function inviteLink(user) {
  return location.origin + location.pathname.replace(/[^/]*$/, "map.html") + "?ref=" + encodeURIComponent(user.uid);
}

function inviteHTML(user) {
  const head = '<div style="font:800 15px Inter,sans-serif;color:#c7d2fe;">Invite ' + THRESHOLD + " aspirants &rarr; free Map Atlas key</div>" +
    '<p style="margin:6px 0 10px;color:#cbd5e1;">When ' + THRESHOLD +
      " friends sign up and complete a quiz, you earn a free 1-device key. You can also submit a genuine study-group review for the owner to approve.</p>";
  if (!user) {
    return head +
      '<a href="index.html" style="display:inline-block;padding:9px 14px;border-radius:10px;background:#5b63f6;color:#fff;font:700 13px Inter,sans-serif;text-decoration:none;">Sign in on the Dashboard to get your link &rarr;</a>';
  }
  return head +
    '<div id="refProg" style="font:700 13px Inter,sans-serif;margin-bottom:8px;">Loading your invites&hellip;</div>' +
    '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
      '<input id="refLink" readonly value="' + esc(inviteLink(user)) + '" style="flex:1 1 180px;min-width:0;padding:9px 11px;border-radius:10px;border:1px solid rgba(148,163,184,.4);background:rgba(2,6,23,.5);color:#e5e7eb;font:500 12px ui-monospace,monospace;">' +
      '<button id="refCopy" type="button" style="padding:9px 14px;border-radius:10px;border:0;background:#5b63f6;color:#fff;font:700 13px Inter,sans-serif;cursor:pointer;">Copy</button>' +
    "</div>" +
    '<button id="refReviewToggle" type="button" style="margin-top:10px;background:none;border:0;color:#93c5fd;font:600 12px Inter,sans-serif;cursor:pointer;padding:0;text-decoration:underline;">I shared a review in a study group &rarr;</button>' +
    '<form id="refReviewForm" style="display:none;margin-top:8px;gap:7px;flex-direction:column;">' +
      '<input id="refProof" required placeholder="Link or where you shared it (e.g. Telegram group name)" style="padding:9px 11px;border-radius:10px;border:1px solid rgba(148,163,184,.4);background:rgba(2,6,23,.5);color:#e5e7eb;font:500 12px Inter,sans-serif;">' +
      '<textarea id="refNote" rows="2" placeholder="Anything to help the owner verify (optional)" style="padding:9px 11px;border-radius:10px;border:1px solid rgba(148,163,184,.4);background:rgba(2,6,23,.5);color:#e5e7eb;font:500 12px Inter,sans-serif;resize:vertical;"></textarea>' +
      '<button type="submit" style="padding:9px 14px;border-radius:10px;border:0;background:#10b981;color:#06281d;font:800 13px Inter,sans-serif;cursor:pointer;">Submit review for approval</button>' +
    "</form>";
}

function wireInvite(root, user) {
  if (!user || !root.querySelector("#refCopy")) return; // signed-out card has only a sign-in link
  root.querySelector("#refCopy").addEventListener("click", async () => {
    const v = root.querySelector("#refLink").value;
    try { await navigator.clipboard.writeText(v); toast("Invite link copied"); }
    catch (_) { const i = root.querySelector("#refLink"); i.focus(); i.select(); toast("Press Ctrl/Cmd+C to copy"); }
  });
  root.querySelector("#refReviewToggle").addEventListener("click", () => {
    const f = root.querySelector("#refReviewForm");
    f.style.display = f.style.display === "none" ? "flex" : "none";
  });
  root.querySelector("#refReviewForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const proof = root.querySelector("#refProof").value.trim();
    if (!proof) return;
    try {
      await addDoc(collection(db, "review_requests"), {
        userUid: user.uid, userEmail: user.email || null,
        proof: proof.slice(0, 500), note: (root.querySelector("#refNote").value || "").slice(0, 2000),
        status: "Open", createdAt: serverTimestamp()
      });
      root.querySelector("#refReviewForm").reset();
      root.querySelector("#refReviewForm").style.display = "none";
      toast("Sent to the owner for approval");
    } catch (_) { toast("Could not submit — check your connection"); }
  });
  (async () => {
    try {
      const list = await myReferrals(user);
      const active = list.filter(r => r.active === true).length;
      root.querySelector("#refProg").innerHTML =
        "Qualified invites: <span style='color:#34d399'>" + active + " / " + THRESHOLD + "</span>" +
        (list.length > active ? " &middot; " + (list.length - active) + " signed up, not active yet" : "") +
        (active >= THRESHOLD ? " &mdash; you've hit the target! The owner will issue your key shortly." : "");
    } catch (_) { root.querySelector("#refProg").textContent = ""; }
  })();
}

function unlockedNow() {
  try {
    const g = document.getElementById("unlockGate");
    if (g && g.classList.contains("unlocked")) return true;
    if (localStorage.getItem("ukpcs_map_key_v1")) return true;
  } catch (_) {}
  return false;
}

// Floating "Invite & earn" button + popup, shown once the map is unlocked so keyed users can keep referring.
function ensureLauncher(user) {
  if (document.getElementById("refLauncher")) return;
  const btn = document.createElement("button");
  btn.id = "refLauncher"; btn.type = "button"; btn.innerHTML = "&#127873; Invite &amp; earn";
  btn.style.cssText = "position:fixed;left:14px;bottom:14px;z-index:9998;display:none;padding:10px 15px;border:0;border-radius:999px;" +
    "background:#5b63f6;color:#fff;font:700 13px Inter,system-ui,sans-serif;box-shadow:0 10px 26px rgba(2,6,23,.4);cursor:pointer;";
  document.body.appendChild(btn);
  let modal = null;
  btn.addEventListener("click", () => {
    if (modal) { modal.remove(); modal = null; return; }
    modal = document.createElement("div");
    modal.style.cssText = "position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;" +
      "background:rgba(2,6,23,.55);-webkit-backdrop-filter:blur(3px);backdrop-filter:blur(3px);padding:16px;";
    const panel = card(inviteHTML(user)); panel.style.margin = "0";
    const close = document.createElement("button");
    close.type = "button"; close.innerHTML = "&#10005;";
    close.style.cssText = "position:absolute;top:-12px;right:-12px;width:32px;height:32px;border-radius:50%;border:0;" +
      "background:#111827;color:#fff;font:700 15px Inter,sans-serif;cursor:pointer;";
    const holder = document.createElement("div"); holder.style.cssText = "position:relative;width:100%;max-width:460px;";
    holder.appendChild(panel); holder.appendChild(close);
    modal.appendChild(holder); document.body.appendChild(modal);
    wireInvite(panel, user);
    const shut = () => { if (modal) { modal.remove(); modal = null; } };
    close.addEventListener("click", shut);
    modal.addEventListener("click", e => { if (e.target === modal) shut(); });
  });
  const reflect = () => { btn.style.display = unlockedNow() ? "inline-flex" : "none"; };
  reflect();
  const g = document.getElementById("unlockGate");
  if (g) new MutationObserver(reflect).observe(g, { attributes: true, attributeFilter: ["class"] });
  let n = 0; const iv = setInterval(() => { reflect(); if (++n > 20) clearInterval(iv); }, 1500);
}

// Insert a #refCard first in the get-a-key flow — above the ₹49 pay drawer if present.
function placeCard(gate, c) {
  const pay = document.getElementById("payDrawer");
  if (pay && pay.parentNode) pay.parentNode.insertBefore(c, pay);
  else gate.appendChild(c);
}

// Renders for EVERYONE: signed-out shows a "sign in to get your link" CTA; signed-in fills the link +
// progress + review; a granted user sees the earned-key banner. Called once anonymously on load, then
// again when auth resolves — idempotent via the card's data-uid.
async function mountOnMap(user) {
  const gate = document.querySelector(".g-access") || document.querySelector(".ukmap-lock-inner");
  if (!gate) return;

  // Granted user: show the earned-key banner + autofill the unlock form, replacing any invite card.
  if (user) {
    try {
      const gdoc = await getDoc(doc(db, "grants", user.uid));
      if (gdoc.exists() && gdoc.data().keyId) {
        const code = gdoc.data().keyId;
        const input = document.getElementById("unlockCodeInput");
        if (input) { input.type = "text"; input.value = code; }
        const old = gate.querySelector("#refCard"); if (old) old.remove();
        const banner = card(
          '<div style="font:800 15px Inter,sans-serif;color:#a7f3d0;">&#127881; You earned free Map Atlas access</div>' +
          '<p style="margin:6px 0 0;">Your key is filled in below &mdash; just tap <b>Unlock map</b>.</p>' +
          '<div style="margin-top:8px;font:700 14px ui-monospace,monospace;color:#fff;letter-spacing:1px;">' + esc(code) + "</div>");
        banner.id = "refCard"; banner.dataset.uid = "__granted"; placeCard(gate, banner);
        ensureLauncher(user);
        return;
      }
    } catch (_) {}
  }

  const want = user ? user.uid : "__anon";
  let c = gate.querySelector("#refCard");
  if (!c || c.dataset.uid !== want) {       // render, or re-render when auth state changed
    if (c) c.remove();
    c = card(inviteHTML(user)); c.id = "refCard"; c.dataset.uid = want;
    placeCard(gate, c);
    wireInvite(c, user);
  }
  if (user) ensureLauncher(user);           // launcher (for unlocked users) only once signed in
}

/* ============================== map-quiz.html ============================== */
function mountOnQuiz(user) {
  const box = document.getElementById("mqReviewBox");
  if (!box) return;
  let fired = false;
  const check = () => {
    if (fired) return;
    const visible = box.classList.contains("show") || getComputedStyle(box).display !== "none";
    if (visible) { fired = true; markReferralActive(user); obs.disconnect(); }
  };
  const obs = new MutationObserver(check);
  obs.observe(box, { attributes: true, attributeFilter: ["class", "style"] });
  check();
}

/* ============================== admin-atlas.html ============================== */
async function mountOnAdmin(user) {
  if (!user || user.email !== OWNER_EMAIL) return;
  let host = document.getElementById("refAdmin");
  if (!host) {
    host = document.createElement("section"); host.id = "refAdmin";
    host.style.cssText = "max-width:920px;margin:18px auto;padding:0 14px;font:400 14px Inter,system-ui,sans-serif;";
    (document.querySelector("main") || document.body).appendChild(host);
  }
  host.innerHTML = '<h2 style="font:800 18px Inter,sans-serif;margin:0 0 4px;">Refer-to-Unlock &mdash; grant queue</h2>' +
    '<p style="color:#64748b;margin:0 0 12px;font-size:12.5px;">Activity is self-reported by the invitee\u2019s browser (Spark has no server check). ' +
    "Glance at the invited emails for fakes before granting.</p><div id='refQ'>Loading\u2026</div>";
  const out = host.querySelector("#refQ");

  async function mintAndGrant(earnerUid, reason, reqId) {
    const keyId = reason.slice(0, 3) + "-" + Math.random().toString(36).slice(2, 8);
    await setDoc(doc(db, "map_keys", keyId), {
      active: true, source: reason, earnedByUid: earnerUid, createdAt: serverTimestamp()
    });
    await setDoc(doc(db, "grants", earnerUid), { keyId, reason, grantedAt: serverTimestamp() });
    if (reqId) { try { await updateDoc(doc(db, "review_requests", reqId), { status: "Granted", keyId }); } catch (_) {} }
    return keyId;
  }

  try {
    // group all referrals by referrer
    const snap = await getDocs(collection(db, "referrals"));
    const byRef = {};
    snap.forEach(d => {
      const r = d.data(); if (!r.referrerUid) return;
      (byRef[r.referrerUid] = byRef[r.referrerUid] || []).push(r);
    });
    const rows = [];
    for (const uid of Object.keys(byRef)) {
      const active = byRef[uid].filter(r => r.active === true).length;
      if (active < THRESHOLD) continue;
      const granted = (await getDoc(doc(db, "grants", uid))).exists();
      const emails = byRef[uid].filter(r => r.active).map(r => esc(r.referredEmail || "?")).join(", ");
      rows.push(
        "<div style='padding:11px 13px;border:1px solid #e2e8f0;border-radius:12px;margin-bottom:8px;'>" +
        "<div style='font-weight:700;'>Referrer <code>" + esc(uid) + "</code> &middot; " + active + " active invites</div>" +
        "<div style='color:#64748b;font-size:12px;margin:3px 0 7px;'>" + emails + "</div>" +
        (granted
          ? "<span style='color:#16a34a;font-weight:700;'>&#10003; Key already granted</span>"
          : "<button data-grant='" + esc(uid) + "' style='padding:8px 13px;border:0;border-radius:9px;background:#5b63f6;color:#fff;font-weight:700;cursor:pointer;'>Grant free key</button>") +
        "</div>");
    }

    // pending review proofs
    const rsnap = await getDocs(collection(db, "review_requests"));
    const reviews = [];
    rsnap.forEach(d => { const r = d.data(); if (r.status === "Open") reviews.push(Object.assign({ id: d.id }, r)); });
    const rrows = reviews.map(r =>
      "<div style='padding:11px 13px;border:1px solid #e2e8f0;border-radius:12px;margin-bottom:8px;'>" +
      "<div style='font-weight:700;'>Review proof &middot; " + esc(r.userEmail || r.userUid) + "</div>" +
      "<div style='color:#334155;font-size:12.5px;margin:3px 0;'>" + esc(r.proof) + "</div>" +
      (r.note ? "<div style='color:#64748b;font-size:12px;margin-bottom:7px;'>" + esc(r.note) + "</div>" : "") +
      "<button data-grantreview='" + esc(r.userUid) + "' data-req='" + esc(r.id) + "' style='padding:8px 13px;border:0;border-radius:9px;background:#10b981;color:#06281d;font-weight:800;cursor:pointer;'>Approve &amp; grant key</button>" +
      "</div>");

    out.innerHTML =
      "<h3 style='font:700 14px Inter,sans-serif;margin:10px 0 6px;'>Reached " + THRESHOLD + " invites</h3>" +
      (rows.join("") || "<p style='color:#94a3b8;'>Nobody yet.</p>") +
      "<h3 style='font:700 14px Inter,sans-serif;margin:16px 0 6px;'>Review proofs to approve</h3>" +
      (rrows.join("") || "<p style='color:#94a3b8;'>None waiting.</p>");

    out.querySelectorAll("[data-grant]").forEach(b => b.addEventListener("click", async () => {
      b.disabled = true; b.textContent = "Granting\u2026";
      try { const k = await mintAndGrant(b.getAttribute("data-grant"), "referral"); toast("Key " + k + " granted"); mountOnAdmin(user); }
      catch (_) { b.disabled = false; b.textContent = "Grant free key"; toast("Failed — try again"); }
    }));
    out.querySelectorAll("[data-grantreview]").forEach(b => b.addEventListener("click", async () => {
      b.disabled = true; b.textContent = "Granting\u2026";
      try { const k = await mintAndGrant(b.getAttribute("data-grantreview"), "review", b.getAttribute("data-req")); toast("Key " + k + " granted"); mountOnAdmin(user); }
      catch (_) { b.disabled = false; b.textContent = "Approve & grant key"; toast("Failed — try again"); }
    }));
  } catch (e) {
    out.innerHTML = "<p style='color:#ef4444;'>Could not load the queue: " + esc(e.message || e) + "</p>";
  }
}

/* ---------- route by page ---------- */
const onMapPage = () => document.querySelector(".g-access") || document.querySelector(".ukmap-lock-inner");

// Render the invite card straight away (even before/without sign-in) so it's as visible as the pay drawer.
function renderAnon() { if (onMapPage()) mountOnMap(null); }
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", renderAnon);
else renderAnon();

onAuthStateChanged(auth, async (user) => {
  if (user) await captureReferralOnce(user);
  if (onMapPage()) mountOnMap(user);              // null → keep the signed-out card; user → fill it in
  else if (user && document.getElementById("mqReviewBox")) mountOnQuiz(user);
  if (user && user.email === OWNER_EMAIL && /admin-atlas/i.test(location.pathname)) mountOnAdmin(user);
});
