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
const INVITED_CODE = "ukpcs_invited_code_v1";     // localStorage: short code shown to the invited friend (persists)
const NEW_USER_WINDOW_MS = 15 * 60 * 1000;        // only count a referral if the account is brand new

// Short, readable, unique-per-person code = last 5 chars of the account id, uppercased.
// It's only a DISPLAY of the id (attribution always rides on the full id), so it needs no storage of its own.
function refCode(uid) { return String(uid || "").replace(/[^A-Za-z0-9]/g, "").slice(-5).toUpperCase(); }

/* ---------- capture ?ref=… as early as possible (survives the login redirect) ---------- */
try {
  const r = new URLSearchParams(location.search).get("ref");
  if (r && /^[A-Za-z0-9_-]{6,}$/.test(r)) {
    localStorage.setItem(PENDING_REF, r);
    localStorage.setItem(INVITED_CODE, refCode(r));   // so the friend keeps seeing who invited them after sign-in
  }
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

/* ---------- "madgraphism" card styling (dark glass + iridescent glow), injected once ---------- */
const REF_CSS =
  '.ref-mad{position:relative;overflow:hidden;margin:14px auto 0;max-width:460px;width:100%;box-sizing:border-box;' +
    'padding:18px 18px 19px;border-radius:22px;background:#0e0f13;color:#e7e9ee;border:1px solid rgba(255,255,255,.08);' +
    'box-shadow:0 18px 50px rgba(2,6,23,.45);font-family:inherit;font-size:13px;line-height:1.5;}' +
  '.ref-mad button,.ref-mad input,.ref-mad textarea,.ref-mad a{font-family:inherit;}' + // match the page font (Plus Jakarta Sans)
  '.ref-mad::before{content:"";position:absolute;z-index:0;left:50%;top:-65%;width:170%;height:150%;transform:translateX(-50%);' +
    'background:conic-gradient(from 160deg at 50% 50%,#ff6b9d,#ffd166,#06d6a0,#4cc9f0,#b388ff,#ff6b9d);' +
    'filter:blur(48px);opacity:.34;pointer-events:none;animation:ref-spin 14s linear infinite;}' +
  '@keyframes ref-spin{to{transform:translateX(-50%) rotate(360deg);}}' +
  '@media (prefers-reduced-motion:reduce){.ref-mad::before{animation:none;}}' +
  '.ref-mad>*{position:relative;z-index:1;}' +
  '.ref-ico{width:34px;height:34px;border-radius:11px;background:rgba(255,255,255,.08);display:flex;align-items:center;justify-content:center;font-size:17px;margin-bottom:9px;}' +
  '.ref-h{font-weight:800;font-size:17px;color:#fff;letter-spacing:-.2px;}' +
  '.ref-sub{margin:4px 0 13px;color:#aab2c5;}' +
  '.ref-ticks{display:flex;flex-direction:column;gap:8px;margin:0 0 14px;}' +
  '.ref-tick{display:flex;align-items:flex-start;gap:9px;color:#d7dbe6;}' +
  '.ref-tick i{flex:none;width:18px;height:18px;margin-top:1px;border-radius:50%;background:rgba(6,214,160,.18);color:#34d399;' +
    'display:flex;align-items:center;justify-content:center;font-style:normal;font-weight:900;font-size:11px;}' +
  '.ref-prog{font-weight:700;font-size:13px;margin:0 0 9px;color:#c7d2fe;}' +
  '.ref-invited{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:0 0 13px;padding:9px 11px;border-radius:13px;' +
    'background:rgba(52,211,153,.12);border:1px solid rgba(52,211,153,.32);color:#a7f3d0;font-weight:600;}' +
  '.ref-invited small{color:#8fe8c4;font-weight:600;}' +
  '.ref-codebox{width:86px;text-align:center;letter-spacing:3px;font-weight:800;font-size:14px;padding:6px 8px;border-radius:9px;' +
    'border:1px solid rgba(255,255,255,.2);background:rgba(255,255,255,.1);color:#fff;}' +
  '.ref-code{margin:0 0 10px;color:#c7d2fe;font-weight:600;}' +
  '.ref-code b{letter-spacing:3px;color:#fff;font-size:15px;}' +
  '.ref-linkrow{display:flex;gap:8px;flex-wrap:wrap;}' +
  '.ref-link{flex:1 1 180px;min-width:0;padding:11px 12px;border-radius:13px;border:1px solid rgba(255,255,255,.12);' +
    'background:rgba(255,255,255,.05);color:#e7e9ee;font-weight:500;font-size:12px;}' + // inherits the page font like the rest of the card
  '.ref-copy,.ref-cta{border:0;cursor:pointer;background:#fff;color:#0e0f13;font-weight:800;font-size:13px;}' +
  '.ref-copy{padding:11px 17px;border-radius:13px;}' +
  '.ref-cta{display:block;width:100%;box-sizing:border-box;margin-top:2px;padding:12px;border-radius:999px;text-align:center;text-decoration:none;}' +
  '.ref-rev{margin-top:12px;background:none;border:0;color:#9db4ff;font-weight:600;font-size:12px;cursor:pointer;padding:0;text-decoration:underline;}' +
  '.ref-form{display:none;margin-top:9px;gap:8px;flex-direction:column;}' +
  '.ref-form input,.ref-form textarea{padding:10px 12px;border-radius:13px;border:1px solid rgba(255,255,255,.12);' +
    'background:rgba(255,255,255,.05);color:#e7e9ee;font-weight:500;font-size:12px;resize:vertical;}' +
  '.ref-submit{padding:11px 14px;border-radius:13px;border:0;background:#10b981;color:#06281d;font-weight:800;font-size:13px;cursor:pointer;}';

function injectStyle() {
  if (document.getElementById("ref-style")) return;
  const s = document.createElement("style"); s.id = "ref-style"; s.textContent = REF_CSS;
  document.head.appendChild(s);
}

// Build the styled card element (div.ref-mad) with the invite content inside.
function makeInviteCard(user) {
  injectStyle();
  const d = document.createElement("div"); d.className = "ref-mad"; d.innerHTML = inviteHTML(user);
  return d;
}

function inviteHTML(user) {
  // The invited friend's auto-filled code (the referrer's last 5) — shown when you arrived via a link,
  // hidden for the referrer looking at their own card.
  let invited = ""; try { invited = localStorage.getItem(INVITED_CODE) || ""; } catch (_) {}
  if (user && refCode(user.uid) === invited) invited = "";
  const invitedChip = invited
    ? '<div class="ref-invited">&#127873; Invited with code <input class="ref-codebox" readonly value="' + esc(invited) + '">' +
      "<small>auto-applied &middot; finish a quiz to credit your inviter</small></div>"
    : "";

  const head = invitedChip +
    '<div class="ref-ico">&#127873;</div>' +
    '<div class="ref-h">Invite ' + THRESHOLD + " aspirants &rarr; free key</div>" +
    '<div class="ref-sub">Unlock the Map Atlas free &mdash; no payment needed.</div>' +
    '<div class="ref-ticks">' +
      '<div class="ref-tick"><i>&#10003;</i><span>' + THRESHOLD + " friends sign up &amp; finish a quiz &rarr; your key</span></div>" +
      '<div class="ref-tick"><i>&#10003;</i><span>Unlocks Find It, Name It, Match &amp; Timed Test</span></div>' +
      '<div class="ref-tick"><i>&#10003;</i><span>Or share a genuine study-group review for approval</span></div>' +
    "</div>";
  if (!user) {
    return head + '<a class="ref-cta" href="index.html">Sign in to get your invite link &rarr;</a>';
  }
  return head +
    '<div class="ref-code">Your invite code <b>' + esc(refCode(user.uid)) + "</b> &middot; auto-fills for anyone who opens your link</div>" +
    '<div id="refProg" class="ref-prog">Loading your invites&hellip;</div>' +
    '<div class="ref-linkrow">' +
      '<input id="refLink" class="ref-link" readonly value="' + esc(inviteLink(user)) + '">' +
      '<button id="refCopy" class="ref-copy" type="button">Copy</button>' +
    "</div>" +
    '<button id="refReviewToggle" class="ref-rev" type="button">I shared a review in a study group &rarr;</button>' +
    '<form id="refReviewForm" class="ref-form">' +
      '<input id="refProof" required placeholder="Link or where you shared it (e.g. Telegram group name)">' +
      '<textarea id="refNote" rows="2" placeholder="Anything to help the owner verify (optional)"></textarea>' +
      '<button type="submit" class="ref-submit">Submit review for approval</button>' +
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
    f.style.display = (f.style.display === "flex") ? "none" : "flex"; // class hides by default; open on first click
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
    const panel = makeInviteCard(user); panel.style.margin = "0";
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
        injectStyle();
        const banner = document.createElement("div"); banner.className = "ref-mad";
        banner.innerHTML =
          '<div class="ref-ico">&#127881;</div>' +
          '<div class="ref-h">You earned free Map Atlas access</div>' +
          '<div class="ref-sub">Your key is filled in below &mdash; just tap <b>Unlock map</b>.</div>' +
          '<div class="ref-link" style="text-align:center;letter-spacing:1px;">' + esc(code) + "</div>";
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
    c = makeInviteCard(user); c.id = "refCard"; c.dataset.uid = want;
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
    host.style.cssText = "max-width:920px;margin:18px auto;padding:0 14px;font-size:14px;";
    (document.querySelector("main") || document.body).appendChild(host);
  }
  host.innerHTML = '<h2 style="font-weight:800;font-size:18px;margin:0 0 4px;">Refer-to-Unlock &mdash; approvals</h2>' +
    '<p style="color:#64748b;margin:0 0 12px;font-size:12.5px;">Every referrer is listed with how many invited friends are active. ' +
    "Activity is self-reported by the friend\u2019s browser (Spark has no server check), so glance at the emails for fakes. " +
    "You can <b>Grant</b> at 5 / 5, or grant manually any time \u2014 it mints a 1-device key and fills it in for them.</p>" +
    "<div id='refQ'>Loading\u2026</div>";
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
    const uids = Object.keys(byRef).sort((a, b) =>
      byRef[b].filter(r => r.active === true).length - byRef[a].filter(r => r.active === true).length);
    const rows = [];
    for (const uid of uids) {
      const list = byRef[uid];
      const active = list.filter(r => r.active === true).length;
      const pending = list.length - active;
      const reached = active >= THRESHOLD;
      const granted = (await getDoc(doc(db, "grants", uid))).exists();
      const activeEmails = list.filter(r => r.active).map(r => esc(r.referredEmail || "?")).join(", ") || "none yet";
      rows.push(
        "<div style='padding:11px 13px;border:1px solid " + (reached && !granted ? "#bbf7d0;background:#f0fdf4;" : "#e2e8f0;") + "border-radius:12px;margin-bottom:8px;'>" +
        "<div style='display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center;'>" +
          "<div style='font-weight:700;'>Code <code style='background:#eef2ff;padding:1px 6px;border-radius:5px;'>" + esc(refCode(uid)) + "</code> " +
            "<span style='color:" + (reached ? "#16a34a" : "#64748b") + ";'>" + active + " / " + THRESHOLD + " active</span>" +
            (pending ? " <span style='color:#94a3b8;font-size:12px;'>(+" + pending + " not active yet)</span>" : "") + "</div>" +
          (granted
            ? "<span style='color:#16a34a;font-weight:700;'>&#10003; Key granted</span>"
            : "<button data-grant='" + esc(uid) + "' style='padding:8px 13px;border:0;border-radius:9px;background:" + (reached ? "#16a34a" : "#5b63f6") + ";color:#fff;font-weight:700;cursor:pointer;'>" + (reached ? "Grant free key" : "Grant anyway") + "</button>") +
        "</div>" +
        "<div style='color:#64748b;font-size:12px;margin-top:6px;'>Invited (active): " + activeEmails + "</div>" +
        "<div style='color:#cbd5e1;font-size:11px;margin-top:3px;'>id " + esc(uid) + "</div>" +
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
      "<h3 style='font-weight:700;font-size:14px;margin:10px 0 6px;'>Referrers (invite 5 &rarr; free key)</h3>" +
      (rows.join("") || "<p style='color:#94a3b8;'>No referrals yet.</p>") +
      "<h3 style='font-weight:700;font-size:14px;margin:16px 0 6px;'>Study-group review proofs</h3>" +
      (rrows.join("") || "<p style='color:#94a3b8;'>None waiting.</p>");

    out.querySelectorAll("[data-grant]").forEach(b => b.addEventListener("click", async () => {
      const orig = b.textContent; b.disabled = true; b.textContent = "Granting\u2026";
      try { const k = await mintAndGrant(b.getAttribute("data-grant"), "referral"); toast("Key " + k + " granted"); mountOnAdmin(user); }
      catch (_) { b.disabled = false; b.textContent = orig; toast("Failed — try again"); }
    }));
    out.querySelectorAll("[data-grantreview]").forEach(b => b.addEventListener("click", async () => {
      const orig = b.textContent; b.disabled = true; b.textContent = "Granting\u2026";
      try { const k = await mintAndGrant(b.getAttribute("data-grantreview"), "review", b.getAttribute("data-req")); toast("Key " + k + " granted"); mountOnAdmin(user); }
      catch (_) { b.disabled = false; b.textContent = orig; toast("Failed — try again"); }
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
  if (user && user.email === OWNER_EMAIL && /admin(-atlas)?\.html/i.test(location.pathname)) mountOnAdmin(user);
});
