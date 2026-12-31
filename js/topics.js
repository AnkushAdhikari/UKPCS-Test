// UKPCS-Test/js/topics.js (Complete Drop-In: 3D-Tilt + Official 5-State CBT + Analysis + Live Set Leaderboard + GSAP Motion)
import { scoreMock } from "./scoring.js";
import {
  addHistoryEntry,
  markQuestionIdsUsed,
  getMockBests,
  recordMockBest,
} from "./storage.js";
import {
  fetchManifestCloud,
  fetchQuestionSetCloud,
  submitSetAttemptCloud,
  renderInstantLeaderboardCard,
  makeSafeSetKey,
} from "./cloud.js";

const SET_SIZE = 50;

const ICON_CHECK = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`;
const ICON_RETEST = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg>`;
const ICON_PLAY = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="6 3 20 12 6 21 6 3"/></svg>`;
const ICON_BOOK = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/></svg>`;
const ICON_BACK = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m12 19-7-7 7-7"/><path d="M19 12H5"/></svg>`;

const SUBJ_THEMES = {
  "Uttarakhand Special": { accent: "#10b981", glow: "rgba(16,185,129,0.34)" },
  "History": { accent: "#8b5cf6", glow: "rgba(139,92,246,0.34)" },
  "Polity": { accent: "#3b82f6", glow: "rgba(59,130,246,0.34)" },
  "Geography": { accent: "#06b6d4", glow: "rgba(6,182,212,0.34)" },
  "Economy": { accent: "#14b8a6", glow: "rgba(20,184,166,0.34)" },
  "Science & Technology": { accent: "#6366f1", glow: "rgba(99,102,241,0.34)" },
  "Environment & Ecology": { accent: "#22c55e", glow: "rgba(34,197,94,0.34)" },
  "Current Affairs": { accent: "#f59e0b", glow: "rgba(245,158,11,0.34)" },
  "General Studies Misc": { accent: "#64748b", glow: "rgba(100,116,139,0.34)" },
};

const savedTheme = localStorage.getItem("ukpcs_theme") || "light";
document.documentElement.setAttribute("data-theme", savedTheme);
document.querySelectorAll("[data-theme-set]").forEach(btn => {
  btn.classList.toggle("active", btn.dataset.themeSet === savedTheme);
  btn.onclick = () => {
    document.documentElement.setAttribute("data-theme", btn.dataset.themeSet);
    localStorage.setItem("ukpcs_theme", btn.dataset.themeSet);
    document.querySelectorAll("[data-theme-set]").forEach(b => b.classList.toggle("active", b === btn));
  };
});

const catalogView = document.getElementById("catalogView");
const examView = document.getElementById("examView");
const resultView = document.getElementById("resultView");
const statusMsg = document.getElementById("statusMsg");

const canAnimate = () =>
  typeof window.gsap !== "undefined" &&
  !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[c]));

function formatRichText(text) {
  const lines = String(text ?? "").split("\n");
  const out = [];
  let i = 0;
  while (i < lines.length) {
    if (lines[i].trim().startsWith("|") && lines[i].trim().endsWith("|")) {
      const rows = [];
      while (i < lines.length && lines[i].trim().startsWith("|") && lines[i].trim().endsWith("|")) {
        const cells = lines[i].trim().slice(1, -1).split("|").map(c => c.trim());
        if (!cells.every(c => /^[-:\s]+$/.test(c))) rows.push(cells);
        i++;
      }
      if (rows.length) {
        const head = `<thead><tr>${rows[0].map(c => `<th>${esc(c)}</th>`).join("")}</tr></thead>`;
        const body = rows.length > 1
          ? `<tbody>${rows.slice(1).map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody>`
          : "";
        out.push(`<table class="q-table">${head}${body}</table>`);
      }
    } else {
      out.push(esc(lines[i]));
      i++;
    }
  }
  return out.join("<br>").replace(/(<br>)*(<table)/g, "$2").replace(/(<\/table>)(<br>)*/g, "$1");
}

function bindTiltCards(root) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  root.querySelectorAll(".tilt-card").forEach(card => {
    card.addEventListener("pointermove", (e) => {
      const r = card.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width;
      const y = (e.clientY - r.top) / r.height;
      const rx = (0.5 - y) * 24;
      const ry = (x - 0.5) * 24;
      card.classList.add("is-tilting");
      card.style.transform = `rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
      card.style.setProperty("--gx", `${(x * 100).toFixed(1)}%`);
      card.style.setProperty("--gy", `${(y * 100).toFixed(1)}%`);
    });
    card.addEventListener("pointerleave", () => {
      card.classList.remove("is-tilting");
      card.style.transform = "rotateX(0deg) rotateY(0deg)";
    });
  });
}

let manifest = null;
let activeSubj = "All";
let searchQuery = "";
let selectedTopic = null;
let state = null;
let timerId = null;

const fmtTime = sec => `${String(Math.floor(Math.max(0, sec) / 60)).padStart(2, "0")}:${String(Math.max(0, sec) % 60).padStart(2, "0")}`;

function showView(v) {
  [catalogView, examView, resultView].forEach(el => el.classList.add("hidden"));
  v.classList.remove("hidden");
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function stopTimer() { if (timerId) { clearInterval(timerId); timerId = null; } }

function startTimer() {
  stopTimer();
  const el = document.getElementById("timerDisplay");
  const tick = () => {
    if (el) {
      el.textContent = fmtTime(state.remainingSeconds);
      el.classList.toggle("low", state.remainingSeconds <= 120);
      if (el.parentElement) el.parentElement.classList.toggle("low", state.remainingSeconds <= 120);
    }
    if (state.remainingSeconds <= 0) { submitTest(true); return; }
    state.remainingSeconds -= 1;
  };
  tick();
  timerId = setInterval(tick, 1000);
}

async function init() {
  try {
    manifest = await fetchManifestCloud();
    // books.html links here with ?subject=Polity; an unknown name simply shows everything
    const wanted = (new URLSearchParams(location.search).get("subject") || "").toLowerCase();
    const found = manifest.subjects.find(s => s.subject.toLowerCase() === wanted);
    if (found) activeSubj = found.subject;
    renderPills();
    renderCatalog(true);
  } catch (err) {
    statusMsg.textContent = `Could not load topics: ${err.message}`;
  }
}

function renderPills() {
  const pillsEl = document.getElementById("subjectPills");
  const names = ["All", ...manifest.subjects.map(s => s.subject)];
  pillsEl.innerHTML = names.map(n =>
    `<button type="button" class="btn btn-sm ${n === activeSubj ? "btn-emerald" : "btn-outline"}" data-subj="${esc(n)}">${esc(n)}</button>`
  ).join("");
  pillsEl.querySelectorAll("[data-subj]").forEach(btn => {
    btn.onclick = () => {
      activeSubj = btn.dataset.subj;
      selectedTopic = null;
      renderPills();
      renderCatalog(true);
    };
  });
}

function renderCatalog(animate = true) {
  if (selectedTopic) {
    renderSelectedTopicSets();
    return;
  }

  const container = document.getElementById("subjectGroups");
  const bests = getMockBests ? getMockBests() : {};
  const q = searchQuery.trim().toLowerCase();
  const subjects = manifest.subjects.filter(s => activeSubj === "All" || s.subject === activeSubj);

  const html = subjects.map(s => {
    const theme = SUBJ_THEMES[s.subject] || { accent: "#10b981", glow: "rgba(16,185,129,0.32)" };
    const topics = s.topics.filter(t => !q || t.topic.toLowerCase().includes(q) || s.subject.toLowerCase().includes(q));
    if (!topics.length) return "";

    const cards = topics.map(t => {
      const total = t.count || 0;
      const numSets = t.numSets || Math.max(1, Math.ceil(total / SET_SIZE));
      let doneSets = 0;
      for (let i = 1; i <= numSets; i++) {
        if (bests[`topic:${s.subject}:::${t.topic}:::set${i}`]) doneSets++;
      }
      const estMins = Math.max(5, Math.round(Math.min(SET_SIZE, total) * 0.75));

      return `
        <div class="tilt-wrap">
          <div class="tilt-card" style="--card-accent:${theme.accent};--card-glow:${theme.glow};">
            <div class="tilt-glare"></div>
            <div class="tilt-body">
              <div class="tilt-top">
                <div class="tilt-brand">
                  <div class="tilt-icon">${ICON_BOOK}</div>
                  <span class="tilt-subj">${esc(s.subject)}</span>
                </div>
                <span class="tilt-pill">${numSets} ${numSets === 1 ? "Set" : "Sets"}</span>
              </div>

              <div class="tilt-title">${esc(t.topic)}</div>

              <div class="tilt-meta">
                <div class="tilt-meta-item">
                  <span>Questions</span>
                  <strong>${total} PYQs</strong>
                </div>
                <div class="tilt-meta-item">
                  <span>Per Set</span>
                  <strong>Up to 50 Qs</strong>
                </div>
                <div class="tilt-meta-item">
                  <span>Duration</span>
                  <strong>~${estMins} min</strong>
                </div>
              </div>

              <p class="tilt-desc">
                Timed UKPSC Prelims sets with official +1 / &minus;0.25 marking and full explanations.
              </p>
            </div>

            <div class="tilt-footer">
              <div class="tilt-stat">
                ${doneSets}/${numSets} Done
                <small>${doneSets === numSets ? "Topic completed" : `${numSets - doneSets} sets left`}</small>
              </div>
              <button type="button" class="tilt-cta"
                      data-view-sets="${esc(t.file)}"
                      data-topic-name="${esc(t.topic)}"
                      data-subj-name="${esc(s.subject)}"
                      data-topic-count="${total}">
                View Sets
              </button>
            </div>
          </div>
        </div>
      `;
    }).join("");

    return `
      <section class="mb-2" style="margin-bottom:2rem;">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:0.95rem;">
          <h3 style="display:flex;align-items:center;gap:0.55rem;font-size:1.12rem;">
            <span style="width:10px;height:10px;border-radius:50%;background:${theme.accent};box-shadow:0 0 12px ${theme.glow};"></span>
            ${esc(s.subject)}
          </h3>
          <span class="badge">${topics.length} topics &bull; ${s.count} Qs</span>
        </div>
        <div class="tilt-grid">${cards}</div>
      </section>
    `;
  }).join("");

  container.innerHTML = html || `<div class="card stat-sub">No matching topics found.</div>`;
  bindTiltCards(container);

  // Animate outer .tilt-wrap (never .tilt-card) so 3D hover transforms stay conflict-free
  if (animate && canAnimate()) {
    const wraps = container.querySelectorAll(".tilt-wrap");
    if (wraps.length) {
      window.gsap.killTweensOf(wraps);
      window.gsap.from(wraps, {
        y: 22,
        opacity: 0,
        duration: 0.42,
        stagger: { each: 0.035, from: "start" },
        ease: "power2.out",
        clearProps: "transform,opacity",
      });
    }
  }

  container.querySelectorAll("[data-view-sets]").forEach(btn => {
    btn.onclick = () => {
      selectedTopic = {
        subject: btn.dataset.subjName,
        topic: btn.dataset.topicName,
        file: btn.dataset.viewSets,
        count: Number(btn.dataset.topicCount),
      };
      renderSelectedTopicSets();
      window.scrollTo({ top: 0, behavior: "smooth" });
    };
  });
}

function renderSelectedTopicSets() {
  const container = document.getElementById("subjectGroups");
  const bests = getMockBests ? getMockBests() : {};
  const { subject, topic, file, count } = selectedTopic;
  const numSets = Math.max(1, Math.ceil((count || 0) / SET_SIZE));

  const setCards = Array.from({ length: numSets }, (_, idx) => {
    const start = idx * SET_SIZE + 1;
    const end = Math.min((idx + 1) * SET_SIZE, count);
    const setCount = Math.max(1, end - start + 1);
    const mins = Math.max(5, Math.round(setCount * 0.75));
    const setNum = idx + 1;
    const key = `topic:${subject}:::${topic}:::set${setNum}`;
    const best = bests[key];
    const scoreVal = best ? (best.score ?? best.bestScore ?? best.netScore ?? 0) : null;
    const maxVal = best ? (best.maxMarks ?? setCount) : setCount;

    const actions = best
      ? `
        <div style="display:flex;align-items:center;gap:0.5rem;">
          <span class="badge badge-green" style="padding:0.35rem 0.75rem;">
            ${ICON_CHECK} Done &middot; ${esc(scoreVal)}/${esc(maxVal)}
          </span>
          <button type="button" class="btn btn-outline btn-sm" data-launch-set="${idx}">
            ${ICON_RETEST} Retest
          </button>
        </div>
      `
      : `
        <button type="button" class="tilt-cta" style="padding:0.5rem 1.05rem;font-size:0.8rem;" data-launch-set="${idx}">
          ${ICON_PLAY} Start Set
        </button>
      `;

    return `
      <div class="card" style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:0.85rem;">
        <div>
          <div style="display:flex;align-items:center;gap:0.5rem;">
            <strong style="font-size:1rem;">Set ${setNum}</strong>
            <span class="badge">Q${start}&ndash;${end}</span>
          </div>
          <div class="stat-sub mt-1">${setCount} questions &bull; ${mins} minutes &bull; +1 / &minus;0.25</div>
        </div>
        ${actions}
      </div>
    `;
  }).join("");

  container.innerHTML = `
    <div class="sets-panel">
      <div class="card mb-2" style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:0.85rem;">
        <div>
          <span class="badge badge-blue">${esc(subject)}</span>
          <h2 class="mt-1" style="font-size:1.35rem;">${esc(topic)}</h2>
          <div class="stat-sub">${count} questions split into ${numSets} ${numSets === 1 ? "set" : "sets"} of 50</div>
        </div>
        <button type="button" class="btn btn-outline btn-sm" id="backToAllTopics">
          ${ICON_BACK} Back to Topics
        </button>
      </div>
      <div style="display:flex;flex-direction:column;gap:0.75rem;">
        ${setCards}
      </div>
    </div>
  `;

  if (canAnimate()) {
    window.gsap.from(container.querySelectorAll(".sets-panel .card"), {
      y: 16,
      opacity: 0,
      duration: 0.35,
      stagger: 0.05,
      ease: "power2.out",
      clearProps: "transform,opacity",
    });
  }

  document.getElementById("backToAllTopics").onclick = () => {
    selectedTopic = null;
    renderCatalog(true);
  };

  container.querySelectorAll("[data-launch-set]").forEach(btn => {
    btn.onclick = () => launchTopicSet(subject, topic, file, Number(btn.dataset.launchSet), numSets);
  });
}

document.getElementById("topicFilter").oninput = (e) => {
  searchQuery = e.target.value;
  selectedTopic = null;
  // Skip stagger while typing so live search stays instant
  renderCatalog(false);
};

async function launchTopicSet(subject, topic, file, setIndex = 0, totalSets = 1) {
  const setNum = setIndex + 1;
  const safeSetKey = makeSafeSetKey(file, setNum);
  statusMsg.textContent = `Loading ${topic}${totalSets > 1 ? ` — Set ${setNum}` : ""}...`;
  try {
    const loaded = await fetchQuestionSetCloud(safeSetKey, file, setNum);
    const questions = loaded.filter(q => q.answer);
    if (!questions.length) throw new Error("No questions found in this set.");

    const durationMinutes = Math.max(5, Math.round(questions.length * 0.75));
    state = {
      mockId: `topic-${Date.now()}`,
      mockKey: `topic:${subject}:::${topic}:::set${setNum}`,
      safeSetKey,
      subject,
      topic,
      file,
      setNumber: setNum,
      totalSets,
      title: `${subject} — ${topic}${totalSets > 1 ? ` (Set ${setNum})` : ""}`,
      durationMinutes,
      questions,
      currentIndex: 0,
      answers: {},
      marked: [],
      visited: new Set(),
      remainingSeconds: durationMinutes * 60,
    };
    statusMsg.textContent = "";
    showView(examView);
    renderQuestion();
    renderPalette();
    startTimer();
  } catch (err) {
    statusMsg.textContent = `Error: ${err.message}`;
  }
}

function renderQuestion() {
  const q = state.questions[state.currentIndex];
  const userAns = state.answers[q.id] || "";

  document.getElementById("examTitle").textContent = state.title;
  document.getElementById("qCounter").textContent = `Question ${state.currentIndex + 1} of ${state.questions.length}`;
  document.getElementById("qSubject").textContent = `${q.subject} · ${q.topic}`;
  document.getElementById("qDifficulty").textContent = q.difficulty || "medium";
  document.getElementById("qText").innerHTML = formatRichText(q.question);

  const optsEl = document.getElementById("optionsList");
  optsEl.innerHTML = "";
  ["a", "b", "c", "d"].forEach(l => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `opt-btn ${userAns === l ? "selected" : ""}`;
    btn.innerHTML = `<span class="opt-key">${l}</span><span>${esc(q.options?.[l] || "")}</span>`;
    btn.onclick = () => { state.answers[q.id] = l; renderQuestion(); renderPalette(); };
    optsEl.appendChild(btn);
  });

  document.getElementById("prevBtn").disabled = state.currentIndex === 0;
  document.getElementById("nextBtn").textContent = state.currentIndex === state.questions.length - 1 ? "Save" : "Save & Next";
}

function renderPalette() {
  if (!state.visited) state.visited = new Set();
  const curQ = state.questions[state.currentIndex];
  if (curQ) state.visited.add(curQ.id);

  // Candidate header & section label
  const nameEl = document.getElementById("cbtCandidateName");
  const initEl = document.getElementById("cbtCandidateInitials");
  const secEl = document.getElementById("cbtSectionLabel");
  if (secEl) secEl.textContent = state.subject || "General Studies Paper I";
  if (nameEl || initEl) {
    let cname = "UKPCS Aspirant";
    try {
      const p = JSON.parse(localStorage.getItem("ukpcs_lb_prefs_v1") || "{}");
      const u = JSON.parse(localStorage.getItem("ukpcs_user_v1") || "{}");
      cname = p.displayName || p.name || u.name || cname;
    } catch {}
    if (nameEl) nameEl.textContent = cname;
    if (initEl) {
      const parts = cname.trim().split(/\s+/);
      initEl.textContent = ((parts[0]?.[0] || "") + (parts[1]?.[0] || parts[0]?.[1] || "")).toUpperCase() || "AS";
    }
  }

  const grid = document.getElementById("paletteGrid");
  grid.innerHTML = "";
  let cAns = 0, cNotAns = 0, cNotVis = 0, cMark = 0, cAnsMark = 0;

  state.questions.forEach((q, idx) => {
    const answered = Boolean(state.answers[q.id]);
    const marked = state.marked.includes(q.id);
    const visited = state.visited.has(q.id);

    const btn = document.createElement("button");
    btn.type = "button";
    let cls = "pal-btn";

    if (answered && marked) { cls += " answered-marked"; cAnsMark++; }
    else if (answered) { cls += " answered"; cAns++; }
    else if (marked) { cls += " marked"; cMark++; }
    else if (visited) { cls += " not-answered"; cNotAns++; }
    else { cNotVis++; }

    if (idx === state.currentIndex) cls += " current";
    btn.className = cls;
    btn.textContent = idx + 1;
    btn.onclick = () => { state.currentIndex = idx; renderQuestion(); renderPalette(); };
    grid.appendChild(btn);
  });

  const setNum = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = String(v); };
  setNum("cntAnswered", cAns);
  setNum("cntNotAnswered", cNotAns);
  setNum("cntNotVisited", cNotVis);
  setNum("cntMarked", cMark);
  setNum("cntAnsMarked", cAnsMark);
  document.getElementById("paletteSummary").textContent = `${cAns + cAnsMark} / ${state.questions.length}`;
}

function ensureInstantLeaderboardSlot() {
  let slot = document.getElementById("liveSetLeaderboard");
  if (!slot) {
    slot = document.createElement("div");
    slot.id = "liveSetLeaderboard";
    slot.className = "mb-2";
    const reviewList = document.getElementById("reviewList");
    if (reviewList && reviewList.parentNode) {
      reviewList.parentNode.insertBefore(slot, reviewList);
    } else {
      resultView.appendChild(slot);
    }
  }
  return slot;
}

function ensureAnalysisStyles() {
  if (document.getElementById("ukAnalysisStyles")) return;
  const st = document.createElement("style");
  st.id = "ukAnalysisStyles";
  st.textContent = `
    .an-shell { border-radius: 26px; overflow: hidden; background: var(--surface-solid, #fff); border: 1px solid var(--border); box-shadow: 0 20px 44px rgba(99,102,241,0.14); margin-bottom: 1.25rem; }
    [data-theme="dark"] .an-shell { background: #11182c; }
    .an-hero { position: relative; padding: 1.65rem 1.4rem 3.4rem; background: linear-gradient(150deg, #8b5cf6 0%, #7c3aed 48%, #6366f1 100%); color: #fff; text-align: center; }
    [data-theme="dark"] .an-hero { background: linear-gradient(150deg, #5b21b6 0%, #4c1d95 52%, #312e81 100%); }
    .an-ring-outer { width: 158px; height: 158px; border-radius: 50%; margin: 0.75rem auto 0; display: grid; place-items: center; background: rgba(255,255,255,0.16); }
    .an-ring-mid { width: 132px; height: 132px; border-radius: 50%; display: grid; place-items: center; background: rgba(255,255,255,0.22); }
    .an-ring-core { width: 108px; height: 108px; border-radius: 50%; background: #ffffff; color: #6d28d9; display: flex; flex-direction: column; align-items: center; justify-content: center; box-shadow: 0 10px 24px rgba(30,10,80,0.22); }
    .an-ring-lbl { font-size: 0.7rem; font-weight: 700; color: #64748b; }
    .an-ring-val { font-size: 1.7rem; font-weight: 800; line-height: 1.1; font-variant-numeric: tabular-nums; }
    .an-ring-max { font-size: 0.7rem; font-weight: 700; color: #7c3aed; }
    .an-stats-card { position: relative; z-index: 3; max-width: 560px; margin: -2.4rem auto 1.25rem; background: var(--surface-solid, #fff); border: 1px solid var(--border); border-radius: 20px; padding: 1.15rem 1.35rem; box-shadow: 0 14px 32px rgba(15,23,42,0.1); display: grid; grid-template-columns: 1fr 1fr; gap: 0.95rem 1.25rem; }
    [data-theme="dark"] .an-stats-card { background: #18223d; border-color: rgba(148,163,184,0.16); }
    .an-stat-item { display: flex; align-items: flex-start; gap: 0.55rem; }
    .an-dot { width: 9px; height: 9px; border-radius: 50%; margin-top: 0.35rem; flex-shrink: 0; }
    .an-stat-num { font-size: 1.15rem; font-weight: 800; color: var(--text); font-variant-numeric: tabular-nums; line-height: 1.15; }
    .an-stat-lbl { font-size: 0.75rem; color: var(--muted); font-weight: 600; }
    .an-actions-grid { max-width: 540px; margin: 0 auto 1.45rem; padding: 0 1rem; display: grid; grid-template-columns: repeat(3, 1fr); gap: 1rem 0.75rem; }
    .an-act-btn { display: flex; flex-direction: column; align-items: center; gap: 0.42rem; background: transparent; border: none; cursor: pointer; text-decoration: none; font-family: inherit; color: var(--text); font-size: 0.77rem; font-weight: 700; }
    .an-act-circle { width: 48px; height: 48px; border-radius: 50%; display: grid; place-items: center; color: #fff; box-shadow: 0 8px 18px rgba(15,23,42,0.14); transition: transform 0.18s ease; }
    .an-act-btn:hover .an-act-circle { transform: translateY(-2px) scale(1.04); }
    .an-act-circle svg { width: 20px; height: 20px; stroke: currentColor; fill: none; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
    @media print { .sidebar, .mobile-nav, .an-actions-grid, #liveSetLeaderboard, [data-review-filter] { display: none !important; } }
  `;
  document.head.appendChild(st);
}

async function submitTest(auto = false) {
  if (!auto && !confirm("Submit this set?")) return;
  stopTimer();

  const summary = scoreMock(state.questions, state.answers);
  const timeTakenSec = Math.max(1, state.durationMinutes * 60 - state.remainingSeconds);

  addHistoryEntry({
    mockId: state.mockId,
    mockKey: state.mockKey,
    safeSetKey: state.safeSetKey,
    title: state.title,
    date: new Date().toISOString(),
    timeTakenSec,
    ...summary,
  });

  if (recordMockBest) {
    recordMockBest(state.mockKey, {
      score: summary.netScore,
      bestScore: summary.netScore,
      netScore: summary.netScore,
      maxMarks: summary.maxMarks,
      accuracy: summary.accuracy,
      timeSec: timeTakenSec,
      date: new Date().toISOString(),
    });
  }

  markQuestionIdsUsed(state.questions.map(q => q.id));

  renderResult(summary, state.questions, state.answers, timeTakenSec);
  showView(resultView);

  const lbSlot = ensureInstantLeaderboardSlot();
  lbSlot.innerHTML = `<div class="card mt-2 stat-sub">Calculating your live rank for ${esc(state.title)}...</div>`;

  try {
    const lbResult = await submitSetAttemptCloud({
      setKey: state.safeSetKey,
      subject: state.subject,
      topic: state.topic,
      setNumber: state.setNumber,
      netScore: Number(summary.netScore) || 0,
      accuracy: Number(summary.accuracy) || 0,
      correct: summary.correct || 0,
      wrong: summary.wrong || 0,
      unattempted: summary.skipped || 0,
      total: state.questions.length,
      timeTakenSec,
    });
    renderInstantLeaderboardCard(lbSlot, state.safeSetKey, state.title, lbResult);
    if (canAnimate()) {
      window.gsap.from(lbSlot.children, {
        y: 18,
        opacity: 0,
        duration: 0.45,
        ease: "power2.out",
        clearProps: "transform,opacity",
      });
    }
  } catch (err) {
    lbSlot.innerHTML = `<div class="card mt-2 stat-sub">Score saved locally. Live leaderboard sync skipped: ${esc(err.message)}</div>`;
  }
}

function renderResult(summary, questions, answers, timeTakenSec) {
  ensureAnalysisStyles();

  const setTxt = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
  setTxt("resTitle", state.title);
  setTxt("resScore", `${summary.netScore} / ${summary.maxMarks}`);
  setTxt("resAccuracy", `${summary.accuracy}%`);
  setTxt("resBreakdown", `${summary.correct}C · ${summary.wrong}W · ${summary.skipped}S`);
  setTxt("resTime", fmtTime(timeTakenSec));

  const attempted = (summary.correct || 0) + (summary.wrong || 0);
  const completionPct = questions.length ? Math.round((attempted / questions.length) * 100) : 0;
  const netNum = Number(summary.netScore) || 0;
  const scoreDecimals = Number.isInteger(netNum) ? 0 : 2;

  let heroSlot = document.getElementById("analysisHeroSlot");
  if (!heroSlot) {
    heroSlot = document.createElement("div");
    heroSlot.id = "analysisHeroSlot";
    resultView.insertBefore(heroSlot, resultView.firstChild);
  }

  heroSlot.innerHTML = `
    <section class="an-shell" aria-label="Test Analysis Summary">
      <div class="an-hero">
        <div style="font-size:0.78rem; font-weight:700; opacity:0.88;">${esc(state.title)}</div>
        <div class="an-ring-outer">
          <div class="an-ring-mid">
            <div class="an-ring-core">
              <span class="an-ring-lbl">Your Score</span>
              <span class="an-ring-val" data-target="${esc(netNum)}" data-decimals="${scoreDecimals}">${esc(summary.netScore)}</span>
              <span class="an-ring-max">of ${esc(summary.maxMarks)} pt</span>
            </div>
          </div>
        </div>
        <div style="margin-top:0.65rem; font-size:0.8rem; font-weight:700; opacity:0.92;">
          Accuracy ${esc(summary.accuracy)}% &bull; Time ${fmtTime(timeTakenSec)}
        </div>
      </div>

      <div class="an-stats-card">
        <div class="an-stat-item">
          <span class="an-dot" style="background:#7c3aed;"></span>
          <div><div class="an-stat-num" data-target="${completionPct}" data-suffix="%">${completionPct}%</div><div class="an-stat-lbl">Completion</div></div>
        </div>
        <div class="an-stat-item">
          <span class="an-dot" style="background:#6366f1;"></span>
          <div><div class="an-stat-num" data-target="${questions.length}">${questions.length}</div><div class="an-stat-lbl">Total Questions</div></div>
        </div>
        <div class="an-stat-item">
          <span class="an-dot" style="background:#10b981;"></span>
          <div><div class="an-stat-num" data-target="${summary.correct}">${summary.correct}</div><div class="an-stat-lbl">Correct (+1)</div></div>
        </div>
        <div class="an-stat-item">
          <span class="an-dot" style="background:#ef4444;"></span>
          <div><div class="an-stat-num" data-target="${summary.wrong}">${summary.wrong}</div><div class="an-stat-lbl">Wrong (&minus;0.25)</div></div>
        </div>
      </div>

      <div class="an-actions-grid">
        <button type="button" class="an-act-btn" id="anRetestBtn">
          <span class="an-act-circle" style="background:#0284c7;"><svg viewBox="0 0 24 24"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg></span>
          <span>Retest</span>
        </button>
        <button type="button" class="an-act-btn" id="anReviewBtn">
          <span class="an-act-circle" style="background:#b45309;"><svg viewBox="0 0 24 24"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg></span>
          <span>Review Answers</span>
        </button>
        <button type="button" class="an-act-btn" id="anShareBtn">
          <span class="an-act-circle" style="background:#7c3aed;"><svg viewBox="0 0 24 24"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg></span>
          <span id="anShareLbl">Share Score</span>
        </button>
        <button type="button" class="an-act-btn" id="anPdfBtn">
          <span class="an-act-circle" style="background:#0ea5e9;"><svg viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg></span>
          <span>Save PDF</span>
        </button>
        <button type="button" class="an-act-btn" id="anHomeBtn">
          <span class="an-act-circle" style="background:#db2777;"><svg viewBox="0 0 24 24"><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg></span>
          <span>All Topics</span>
        </button>
        <a href="leaderboard.html?set=${encodeURIComponent(state.safeSetKey)}" class="an-act-btn">
          <span class="an-act-circle" style="background:#475569;"><svg viewBox="0 0 24 24"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/></svg></span>
          <span>Leaderboard</span>
        </a>
      </div>
    </section>
  `;

  // Animate concentric rings, score/stat count-ups, stats card, and 6 action buttons
  if (canAnimate()) {
    const tl = window.gsap.timeline();
    tl.from(
      heroSlot.querySelectorAll(".an-ring-outer, .an-ring-mid, .an-ring-core"),
      {
        scale: 0.55,
        opacity: 0,
        duration: 0.5,
        stagger: 0.08,
        ease: "back.out(1.6)",
        clearProps: "transform,opacity",
      }
    ).from(
      heroSlot.querySelector(".an-stats-card"),
      {
        y: 22,
        opacity: 0,
        duration: 0.4,
        ease: "power2.out",
        clearProps: "transform,opacity",
      },
      "-=0.25"
    ).from(
      heroSlot.querySelectorAll(".an-act-btn"),
      {
        y: 16,
        scale: 0.88,
        opacity: 0,
        duration: 0.35,
        stagger: 0.05,
        ease: "back.out(1.4)",
        clearProps: "transform,opacity",
      },
      "-=0.2"
    );

    const countTl = window.MockMotion?.countUp(
      heroSlot.querySelectorAll("[data-target]"),
      { duration: 0.9 }
    );
    if (countTl) tl.add(countTl, 0.15);
  }

  document.getElementById("anRetestBtn").onclick = () => {
    launchTopicSet(state.subject, state.topic, state.file, state.setNumber - 1, state.totalSets);
  };
  document.getElementById("anReviewBtn").onclick = () => {
    document.getElementById("reviewList")?.scrollIntoView({ behavior: "smooth" });
  };
  document.getElementById("anShareBtn").onclick = async () => {
    const text = `UKPCS Prelims — ${state.title}\nScore: ${summary.netScore}/${summary.maxMarks} | Accuracy: ${summary.accuracy}% | Time: ${fmtTime(timeTakenSec)}`;
    try {
      await navigator.clipboard.writeText(text);
      document.getElementById("anShareLbl").textContent = "Copied!";
      setTimeout(() => { const l = document.getElementById("anShareLbl"); if (l) l.textContent = "Share Score"; }, 1800);
    } catch { alert(text); }
  };
  document.getElementById("anPdfBtn").onclick = () => window.print();
  document.getElementById("anHomeBtn").onclick = () => { renderCatalog(true); showView(catalogView); };

  const renderList = (filter) => {
    const filtered = questions
      .map((q, i) => ({ q, i, userAns: answers[q.id] || "" }))
      .filter(({ q, userAns }) => {
        if (filter === "wrong") return userAns && userAns !== q.answer;
        if (filter === "correct") return userAns === q.answer;
        if (filter === "skipped") return !userAns;
        return true;
      });

    document.getElementById("reviewList").innerHTML = filtered.length
      ? filtered.map(({ q, i, userAns }) => {
          const badge = !userAns
            ? `<span class="badge">Unattempted</span>`
            : userAns === q.answer
            ? `<span class="badge badge-green">Correct (+1)</span>`
            : `<span class="badge badge-red">Wrong (-0.25)</span>`;
          const opts = ["a", "b", "c", "d"].map(l => {
            const c = l === q.answer ? "correct" : (l === userAns ? "wrong" : "");
            return `<div class="opt-btn ${c}" style="cursor:default;"><span class="opt-key">${l}</span><span>${esc(q.options?.[l] || "")}</span></div>`;
          }).join("");
          return `
            <div class="card mb-2">
              <div class="q-meta"><strong>Q${i + 1}.</strong> ${badge} ${q.exam ? `<span class="badge">${esc(q.exam)} ${esc(q.year || "")}</span>` : ""}</div>
              <div class="q-text">${formatRichText(q.question)}</div>
              <div class="options-list">${opts}</div>
              <div class="explanation-box"><strong>Explanation:</strong><br>${formatRichText(q.explanation || "No explanation available.")}</div>
            </div>`;
        }).join("")
      : `<div class="card stat-sub">No questions match this filter.</div>`;
  };

  renderList("all");
  document.querySelectorAll("[data-review-filter]").forEach(b => {
    b.onclick = () => renderList(b.dataset.reviewFilter);
  });
}

document.getElementById("prevBtn").onclick = () => {
  if (state.currentIndex > 0) {
    state.currentIndex--;
    renderQuestion();
    renderPalette();
  }
};
document.getElementById("nextBtn").onclick = () => {
  if (state.currentIndex < state.questions.length - 1) {
    state.currentIndex++;
    renderQuestion();
    renderPalette();
  }
};
document.getElementById("clearBtn").onclick = () => {
  delete state.answers[state.questions[state.currentIndex].id];
  renderQuestion();
  renderPalette();
};
document.getElementById("markBtn").onclick = () => {
  const id = state.questions[state.currentIndex].id;
  if (!state.marked.includes(id)) state.marked.push(id);
  if (state.currentIndex < state.questions.length - 1) state.currentIndex++;
  renderQuestion();
  renderPalette();
};
document.getElementById("submitBtn").onclick = () => submitTest(false);
document.getElementById("backCatalogBtn").onclick = () => { if (confirm("Exit this set?")) { stopTimer(); showView(catalogView); } };
document.getElementById("backToTopicsBtn").onclick = () => { renderCatalog(true); showView(catalogView); };

init();