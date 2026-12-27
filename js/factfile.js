// UKPCS-Test/js/factfile.js
// Uttarakhand Fact File — Source-backed Proof drawer, Student Challenge flow, and Public Correction Log
// Drop-in ES module for topics.html (works alongside existing js/topics.js without breaking CBT flow)
import { auth, db } from "./firebase.js";
import {
  doc,
  getDoc,
  addDoc,
  collection,
  query,
  orderBy,
  limit,
  getDocs,
  serverTimestamp,
  setDoc,
  increment,
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const LOCAL_CHALLENGES_KEY = "ukpcs_fact_challenges_local_v1";

const STATUS_META = {
  verified: {
    symbol: "✓",
    label: "Verified",
    cls: "ff-verified",
    desc: "An official source directly supports this answer.",
  },
  disputed: {
    symbol: "⚠",
    label: "Disputed",
    cls: "ff-disputed",
    desc: "Reliable sources or answer keys disagree; both versions are shown.",
  },
  outdated: {
    symbol: "◷",
    label: "Outdated",
    cls: "ff-outdated",
    desc: "The answer was right at the time but has since changed.",
  },
  unverified: {
    symbol: "?",
    label: "Unverified",
    cls: "ff-unverified",
    desc: "Nobody has attached sufficient official proof yet.",
  },
};

const UK_DISTRICTS = [
  "Almora",
  "Bageshwar",
  "Chamoli",
  "Champawat",
  "Dehradun",
  "Haridwar",
  "Nainital",
  "Pauri Garhwal",
  "Pithoragarh",
  "Rudraprayag",
  "Tehri Garhwal",
  "Udham Singh Nagar",
  "Uttarkashi",
];

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[c]));

/**
 * Deterministic 32-bit FNV-1a key from normalized question text.
 * Matches the same key generator in admin.html so you can verify any of the 4,116 PYQs
 * without modifying all 108 question_sets documents first.
 */
export function makeQuestionKey(rawText) {
  const norm = String(rawText || "")
    .replace(/^Q\s*\d+[.:)\-\s]*/i, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
  let h = 0x811c9dc5;
  for (let i = 0; i < norm.length; i++) {
    h ^= norm.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return "q_" + (h >>> 0).toString(16).padStart(8, "0");
}

const proofCache = new Map();

async function fetchFactFile(qKey) {
  if (proofCache.has(qKey)) return proofCache.get(qKey);
  try {
    const snap = await getDoc(doc(db, "fact_files", qKey));
    const data = snap.exists() ? { id: snap.id, ...snap.data() } : null;
    proofCache.set(qKey, data);
    return data;
  } catch (err) {
    console.warn("Fact File read skipped:", err?.message || err);
    return null;
  }
}

function trackProofOpen(qKey) {
  try {
    setDoc(
      doc(db, "analytics", "fact_file"),
      { proofOpens: increment(1), lastOpenedKey: qKey },
      { merge: true }
    ).catch(() => {});
  } catch {}
}

function formatDateStr(val) {
  if (!val) return "Not yet checked";
  if (typeof val === "string") return val;
  if (typeof val.toDate === "function") {
    return val.toDate().toISOString().slice(0, 10);
  }
  return String(val);
}

function renderBadge(status) {
  const m = STATUS_META[status] || STATUS_META.unverified;
  return `<span class="ff-badge ${m.cls}" title="${esc(m.desc)}">${m.symbol} ${m.label}</span>`;
}

/* ==================== PROOF MODAL ==================== */
let activeProofCtx = null;

async function openProofModal({ qText, subject = "", qKey = null }) {
  const modal = document.getElementById("ffProofModal");
  const body = document.getElementById("ffProofBody");
  const titleEl = document.getElementById("ffProofTitle");
  if (!modal || !body) return;

  const key = qKey || makeQuestionKey(qText);
  activeProofCtx = { qKey: key, qText, subject };

  titleEl.textContent = "Uttarakhand Fact File — Proof";
  body.innerHTML = `<div class="ff-loading">Loading source &amp; verification record...</div>`;
  modal.classList.remove("hidden");
  trackProofOpen(key);

  const rec = await fetchFactFile(key);
  const status = rec?.status || "unverified";
  const m = STATUS_META[status] || STATUS_META.unverified;

  const twoLines = rec?.answerTwoLines
    ? esc(rec.answerTwoLines).replace(/\n/g, "<br>")
    : "No verified two-line proof summary has been published for this question yet.";

  const sourceBlock = rec?.sourceTitle
    ? (rec.sourceUrl
        ? `<a href="${esc(rec.sourceUrl)}" target="_blank" rel="noopener noreferrer">${esc(rec.sourceTitle)}</a>`
        : esc(rec.sourceTitle)) +
      (rec.page ? ` &mdash; <strong>Page / Table: ${esc(rec.page)}</strong>` : "")
    : "Not attached yet (labelled Unverified instead of guessing).";

  const conflictBlock = rec?.conflict
    ? `<div class="ff-conflict-box">
         <div class="ff-field-lbl" style="color:#92400e;">Source / Commission Answer Key Conflict</div>
         <div>${esc(rec.conflict)}</div>
       </div>`
    : "";

  const history = Array.isArray(rec?.changeHistory) ? rec.changeHistory : [];
  const historyHtml = history.length
    ? `<div class="ff-field">
         <div class="ff-field-lbl">Change History</div>
         <ul class="ff-history-list">
           ${history
             .map(
               (h) =>
                 `<li><strong>${esc(h.date || "")}</strong> &mdash; ${esc(h.note || "")}${
                   h.credit ? ` <em>(Credit: ${esc(h.credit)})</em>` : ""
                 }</li>`
             )
             .join("")}
         </ul>
       </div>`
    : "";

  body.innerHTML = `
    <div class="ff-proof-top">
      ${renderBadge(status)}
      <span class="ff-meta-dates">
        Last checked: <strong>${esc(formatDateStr(rec?.dateChecked))}</strong>
        ${rec?.nextReviewDate ? ` &middot; Next review: <strong>${esc(rec.nextReviewDate)}</strong>` : ""}
      </span>
    </div>

    <div class="ff-q-snippet">${esc(qText)}</div>
    <div class="ff-status-explain">${m.symbol} <strong>${m.label}:</strong> ${esc(m.desc)}</div>

    <div class="ff-field">
      <div class="ff-field-lbl">Answer in Two Lines</div>
      <div class="ff-field-val">${twoLines}</div>
    </div>

    <div class="ff-field">
      <div class="ff-field-lbl">Official Source &amp; Page</div>
      <div class="ff-field-val">${sourceBlock}</div>
      ${rec?.archiveNote ? `<div class="ff-archive-note">Archived copy: ${esc(rec.archiveNote)}</div>` : ""}
    </div>

    ${conflictBlock}
    ${historyHtml}

    <div class="ff-proof-footer">
      <span class="ff-key-tag" title="Question verification key">ID: ${esc(key)}</span>
      <div style="display:flex;gap:0.5rem;flex-wrap:wrap;">
        <button type="button" class="cbt-btn" id="ffOpenLogFromProof">Public Correction Log</button>
        <button type="button" class="cbt-btn cbt-btn-primary" id="ffChallengeFromProof">⚑ Challenge Answer</button>
      </div>
    </div>
  `;

  document.getElementById("ffChallengeFromProof").onclick = () => {
    closeProofModal();
    openChallengeModal(activeProofCtx);
  };
  document.getElementById("ffOpenLogFromProof").onclick = () => {
    closeProofModal();
    openCorrectionLogModal();
  };
}

function closeProofModal() {
  document.getElementById("ffProofModal")?.classList.add("hidden");
}

/* ==================== CHALLENGE ANSWER MODAL ==================== */
function openChallengeModal(ctx) {
  const modal = document.getElementById("ffChallengeModal");
  const form = document.getElementById("ffChallengeForm");
  const refEl = document.getElementById("ffChallengeQRef");
  const statusEl = document.getElementById("ffChallengeStatus");
  if (!modal || !form) return;

  activeProofCtx = ctx;
  form.reset();
  statusEl.textContent = "";
  refEl.textContent = `${ctx.subject ? ctx.subject + " · " : ""}${ctx.qText.slice(0, 140)}${
    ctx.qText.length > 140 ? "…" : ""
  }`;

  const districtSel = document.getElementById("ffChallengeDistrict");
  if (districtSel && districtSel.options.length <= 1) {
    UK_DISTRICTS.forEach((d) => {
      const opt = document.createElement("option");
      opt.value = d;
      opt.textContent = d;
      districtSel.appendChild(opt);
    });
  }

  const user = auth?.currentUser;
  const nameInput = document.getElementById("ffChallengeName");
  if (nameInput && user?.displayName) nameInput.value = user.displayName;

  modal.classList.remove("hidden");
}

function closeChallengeModal() {
  document.getElementById("ffChallengeModal")?.classList.add("hidden");
}

async function handleChallengeSubmit(e) {
  e.preventDefault();
  if (!activeProofCtx) return;

  const submitBtn = document.getElementById("ffChallengeSubmitBtn");
  const statusEl = document.getElementById("ffChallengeStatus");
  const reason = document.getElementById("ffChallengeReason").value;
  const source = document.getElementById("ffChallengeSource").value.trim();
  const page = document.getElementById("ffChallengePage").value.trim();
  const district = document.getElementById("ffChallengeDistrict").value;
  const note = document.getElementById("ffChallengeNote").value.trim();
  const creditConsent = document.getElementById("ffChallengeConsent").checked;
  const challengerName = document.getElementById("ffChallengeName").value.trim();

  if (!source || !page || !note) {
    statusEl.textContent = "Please attach a source, page/table number, and short explanation.";
    return;
  }

  submitBtn.disabled = true;
  submitBtn.textContent = "Submitting...";
  statusEl.textContent = "";

  const user = auth?.currentUser;
  const payload = {
    qKey: activeProofCtx.qKey,
    questionPreview: activeProofCtx.qText.slice(0, 260),
    subject: activeProofCtx.subject || "",
    reason,
    source,
    page,
    district: district || "",
    note,
    creditConsent,
    challengerName: creditConsent ? (challengerName || user?.displayName || "Aspirant") : "",
    uid: user?.uid || "guest",
    status: "pending",
    createdAt: serverTimestamp(),
  };

  try {
    await addDoc(collection(db, "fact_challenges"), payload);
    setDoc(
      doc(db, "analytics", "fact_file"),
      { challengesSubmitted: increment(1) },
      { merge: true }
    ).catch(() => {});
    statusEl.style.color = "#15803d";
    statusEl.textContent = "Challenge submitted for editorial review. Thank you for helping verify the bank!";
    setTimeout(() => closeChallengeModal(), 1100);
  } catch (err) {
    // Graceful local fallback if Firestore rules for fact_challenges are not yet published
    try {
      const local = JSON.parse(localStorage.getItem(LOCAL_CHALLENGES_KEY) || "[]");
      local.unshift({ ...payload, createdAt: new Date().toISOString() });
      localStorage.setItem(LOCAL_CHALLENGES_KEY, JSON.stringify(local.slice(0, 50)));
    } catch {}
    statusEl.style.color = "#b45309";
    statusEl.textContent =
      "Saved locally (deploy updated firestore.rules to sync challenges to Firestore).";
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = "Submit Challenge";
  }
}

/* ==================== PUBLIC CORRECTION LOG MODAL ==================== */
async function openCorrectionLogModal() {
  const modal = document.getElementById("ffLogModal");
  const listEl = document.getElementById("ffLogList");
  if (!modal || !listEl) return;

  modal.classList.remove("hidden");
  listEl.innerHTML = `<div class="ff-loading">Loading public correction log...</div>`;

  try {
    const q = query(
      collection(db, "correction_log"),
      orderBy("createdAt", "desc"),
      limit(40)
    );
    const snap = await getDocs(q);
    const rows = [];
    snap.forEach((d) => rows.push({ id: d.id, ...d.data() }));

    if (!rows.length) {
      listEl.innerHTML = `<div class="ff-empty">No public corrections published yet. Accepted student challenges and editorial updates will appear here automatically.</div>`;
      return;
    }

    listEl.innerHTML = rows
      .map((r) => {
        const badge = renderBadge(r.newStatus || "verified");
        return `
          <div class="ff-log-item">
            <div class="ff-log-head">
              <strong>${esc(r.date || formatDateStr(r.createdAt))}</strong>
              ${badge}
            </div>
            <div class="ff-log-q">${esc(r.questionPreview || r.qKey || "")}</div>
            <div class="ff-log-note">${esc(r.summary || "")}</div>
            <div class="ff-log-meta">
              ${r.source ? `<span>Source: ${esc(r.source)}${r.page ? " (p. " + esc(r.page) + ")" : ""}</span>` : ""}
              ${r.credit ? `<span>&middot; Credited to: <strong>${esc(r.credit)}</strong>${r.district ? " (" + esc(r.district) + ")" : ""}</span>` : ""}
              ${r.scoreRecalcNote ? `<div class="ff-recalc-note">${esc(r.scoreRecalcNote)}</div>` : ""}
            </div>
          </div>`;
      })
      .join("");
  } catch (err) {
    listEl.innerHTML = `<div class="ff-empty">Could not load correction log (${esc(err?.message || "check Firestore rules for correction_log")}).</div>`;
  }
}

function closeCorrectionLogModal() {
  document.getElementById("ffLogModal")?.classList.add("hidden");
}

/* ==================== CBT EXAM & RESULT VIEW INTEGRATION ==================== */
function hasSelectedAnswerInExam() {
  const opts = document.getElementById("optionsList");
  if (!opts) return false;
  if (opts.querySelector('input[type="radio"]:checked')) return true;
  if (opts.querySelector(".selected, .active, .is-selected, [aria-checked='true']")) return true;
  return false;
}

function syncExamProofButton() {
  const btn = document.getElementById("ffExamProofBtn");
  if (!btn) return;
  const answered = hasSelectedAnswerInExam();
  btn.disabled = !answered;
  btn.title = answered
    ? "View Uttarakhand Fact File proof for this question"
    : "Select an answer first to view Proof";
}

function enhanceReviewCards() {
  const reviewList = document.getElementById("reviewList");
  if (!reviewList) return;

  const cards = reviewList.children;
  for (const card of cards) {
    if (card.dataset.ffEnhanced === "1") continue;
    card.dataset.ffEnhanced = "1";

    // Extract question text cleanly from the review card
    const qEl =
      card.querySelector(".cbt-q-text, .q-text, .review-q, h4, h3, p") || card;
    const rawText = (qEl.textContent || "").trim();
    if (!rawText || rawText.length < 8) continue;

    const qKey = makeQuestionKey(rawText);
    const bar = document.createElement("div");
    bar.className = "ff-review-bar";
    bar.innerHTML = `
      <span class="ff-review-status" data-ff-key="${esc(qKey)}">${renderBadge("unverified")}</span>
      <div style="display:flex;gap:0.45rem;flex-wrap:wrap;">
        <button type="button" class="cbt-btn ff-btn-sm" data-ff-proof="1">▤ Proof</button>
        <button type="button" class="cbt-btn ff-btn-sm" data-ff-challenge="1">⚑ Challenge</button>
      </div>
    `;
    card.appendChild(bar);

    bar.querySelector("[data-ff-proof]").onclick = () =>
      openProofModal({ qText: rawText, qKey });
    bar.querySelector("[data-ff-challenge]").onclick = () =>
      openChallengeModal({ qKey, qText: rawText, subject: "" });

    // Hydrate live status badge from Firestore (or stay Unverified)
    fetchFactFile(qKey).then((rec) => {
      if (!rec) return;
      const slot = bar.querySelector(".ff-review-status");
      if (slot) {
        slot.innerHTML =
          renderBadge(rec.status || "unverified") +
          (rec.dateChecked
            ? ` <span class="ff-checked-mini">Checked ${esc(formatDateStr(rec.dateChecked))}</span>`
            : "");
      }
    });
  }
}

function initFactFile() {
  // 1. Exam Proof Button
  const examProofBtn = document.getElementById("ffExamProofBtn");
  if (examProofBtn) {
    examProofBtn.onclick = () => {
      if (examProofBtn.disabled) return;
      const qText = (document.getElementById("qText")?.textContent || "").trim();
      const subject = (document.getElementById("qSubject")?.textContent || "").trim();
      if (qText) openProofModal({ qText, subject });
    };
  }

  // Observe option clicks & question changes in #examView
  const optionsList = document.getElementById("optionsList");
  const qTextEl = document.getElementById("qText");
  if (optionsList) {
    optionsList.addEventListener("click", () => setTimeout(syncExamProofButton, 30));
    optionsList.addEventListener("change", () => setTimeout(syncExamProofButton, 30));
    new MutationObserver(() => syncExamProofButton()).observe(optionsList, {
      childList: true,
      subtree: true,
      attributes: true,
    });
  }
  if (qTextEl) {
    new MutationObserver(() => setTimeout(syncExamProofButton, 40)).observe(qTextEl, {
      childList: true,
      subtree: true,
      characterData: true,
    });
  }
  syncExamProofButton();

  // 2. Result Review List Observer
  const reviewList = document.getElementById("reviewList");
  if (reviewList) {
    new MutationObserver(() => enhanceReviewCards()).observe(reviewList, {
      childList: true,
    });
    enhanceReviewCards();
  }

  // 3. Public Correction Log Button in Result View
  const logBtn = document.getElementById("ffCorrectionLogBtn");
  if (logBtn) logBtn.onclick = openCorrectionLogModal;

  // 4. Modal Close & Submit Listeners
  document.getElementById("ffProofCloseBtn")?.addEventListener("click", closeProofModal);
  document.getElementById("ffChallengeCloseBtn")?.addEventListener("click", closeChallengeModal);
  document.getElementById("ffChallengeCancelBtn")?.addEventListener("click", closeChallengeModal);
  document.getElementById("ffLogCloseBtn")?.addEventListener("click", closeCorrectionLogModal);
  document.getElementById("ffChallengeForm")?.addEventListener("submit", handleChallengeSubmit);

  ["ffProofModal", "ffChallengeModal", "ffLogModal"].forEach((id) => {
    const el = document.getElementById(id);
    el?.addEventListener("click", (e) => {
      if (e.target === el) el.classList.add("hidden");
    });
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeProofModal();
      closeChallengeModal();
      closeCorrectionLogModal();
    }
  });

  // Expose helper for optional direct calls from js/topics.js
  window.UKPCSFactFile = {
    makeQuestionKey,
    openProofModal,
    openChallengeModal,
    openCorrectionLogModal,
  };
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initFactFile, { once: true });
} else {
  initFactFile();
}