import { buildMockPaper, loadManifest, loadJsonFile } from "./data.js";
import { scoreMock } from "./scoring.js";
import {
  saveActiveMock,
  loadActiveMock,
  clearActiveMock,
  addHistoryEntry,
  markQuestionIdsUsed,
  getMockBests,
  recordMockBest,
  getLeaderboard,
  getLeaderboardPrefs,
  saveLeaderboardPrefs,
} from "./storage.js";

const setupView = document.getElementById("setupView");
const examView = document.getElementById("examView");
const resultView = document.getElementById("resultView");
const resumeBanner = document.getElementById("resumeBanner");
const statusMsg = document.getElementById("statusMsg");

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
        const isSeparator = cells.every(c => /^[-:\s]+$/.test(c));
        if (!isSeparator) rows.push(cells);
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
  return out
    .join("<br>")
    .replace(/(<br>)*(<table)/g, "$2")
    .replace(/(<\/table>)(<br>)*/g, "$1");
}

const SUBJ_COLORS = {
  "Uttarakhand Special": "#5b63f6",
  "History": "#7c3aed",
  "Polity": "#2563eb",
  "Geography": "#0284c7",
  "Economy": "#0f766e",
  "Science & Technology": "#4f46e5",
  "Environment & Ecology": "#15803d",
  "Current Affairs": "#d97706",
  "General Studies Misc": "#475569",
};

let manifest = null;
let state = null;
let timerId = null;
let lbRange = "week";

function formatTime(sec) {
  const safe = Math.max(0, Math.floor(sec || 0));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function showView(view) {
  [setupView, examView, resultView].forEach(v => v.classList.add("hidden"));
  view.classList.remove("hidden");
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/* ───────── Setup Catalog (Subject Tests Only) & Leaderboard ───────── */
async function initSetupCatalog() {
  const lbSelect = document.getElementById("lbTopicSelect");

  try {
    manifest = await loadManifest();

    if (lbSelect) {
      const lbOpts = [
        `<option value="preset:full_150">Full 150-Q Mock</option>`,
        `<option value="preset:mini_50">Mini 50-Q Mock</option>`,
        `<option value="preset:uk_50">Uttarakhand Special 50-Q</option>`,
        ...manifest.subjects.map(
          s => `<option value="subject:${esc(s.subject)}">Subject: ${esc(s.subject)}</option>`
        ),
      ];
      lbSelect.innerHTML = lbOpts.join("");
      lbSelect.onchange = renderLeaderboard;
    }

    initLeaderboardPrefs();
    renderSubjectCards();
    renderLeaderboard();
  } catch (err) {
    statusMsg.textContent = `Could not load mock catalog: ${err.message}`;
  }
}

function renderSubjectCards() {
  const subjGrid = document.getElementById("subjectMockGrid");
  if (!subjGrid || !manifest) return;

  const bests = getMockBests ? getMockBests() : {};

  subjGrid.innerHTML = manifest.subjects.map(s => {
    const color = SUBJ_COLORS[s.subject] || "#5b63f6";
    const totalClean = s.cleanCount ?? s.count ?? 0;
    const qCount = Math.min(50, totalClean);
    const mins = Math.max(10, Math.round(qCount * 0.75));
    const key = `subject:${s.subject}`;
    const best = bests[key];
    const bestBadge = best
      ? `<span class="badge badge-green">Best: ${esc(best.score)}/${esc(best.maxMarks ?? qCount)}</span>`
      : `<span class="badge">Not attempted</span>`;

    return `
      <div class="card subject-mock-card" style="border-top:3px solid ${color};display:flex;flex-direction:column;justify-content:space-between;gap:0.75rem;">
        <div>
          <div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;flex-wrap:wrap;">
            <span class="badge" style="background:${color}18;color:${color};border-color:${color}44;">Subject Test</span>
            ${bestBadge}
          </div>
          <h4 class="mt-1" style="font-size:1rem;">${esc(s.subject)}</h4>
          <p class="stat-sub mt-1">${qCount} Qs &bull; ${mins} Min &bull; Pool: ${totalClean} clean PYQs</p>
        </div>
        <button type="button" class="btn btn-primary btn-sm" data-subject-mock="${esc(s.subject)}">
          Start Subject Test
        </button>
      </div>
    `;
  }).join("");

  subjGrid.querySelectorAll("[data-subject-mock]").forEach(btn => {
    btn.onclick = () => launchSubjectMock(btn.dataset.subjectMock);
  });
}

function initLeaderboardPrefs() {
  const nameInput = document.getElementById("lbNameInput");
  const optOutEl = document.getElementById("lbOptOut");
  const saveBtn = document.getElementById("lbSavePrefs");
  const prefs = getLeaderboardPrefs ? getLeaderboardPrefs() : { name: "Ankush", optOut: false };

  if (nameInput) nameInput.value = prefs.name || "";
  if (optOutEl) optOutEl.checked = Boolean(prefs.optOut);

  if (saveBtn) {
    saveBtn.onclick = () => {
      if (saveLeaderboardPrefs) {
        saveLeaderboardPrefs({
          name: (nameInput?.value || "").trim() || "Ankush",
          optOut: Boolean(optOutEl?.checked),
        });
      }
      renderLeaderboard();
    };
  }

  document.querySelectorAll("[data-lb-range]").forEach(btn => {
    btn.onclick = () => {
      lbRange = btn.dataset.lbRange;
      document.querySelectorAll("[data-lb-range]").forEach(b => {
        const active = b.dataset.lbRange === lbRange;
        b.classList.toggle("btn-primary", active);
        b.classList.toggle("btn-outline", !active);
      });
      renderLeaderboard();
    };
  });
}

function renderLeaderboard() {
  const lbSelect = document.getElementById("lbTopicSelect");
  const podiumEl = document.getElementById("lbPodium");
  const listEl = document.getElementById("lbList");
  const youEl = document.getElementById("lbYou");
  if (!lbSelect || !podiumEl || !listEl || !youEl || !getLeaderboard) return;

  const topicKey = lbSelect.value || "preset:full_150";
  const data = getLeaderboard(topicKey, lbRange) || {};
  const entries = Array.isArray(data) ? data : (data.entries || data.rows || []);
  const you = data.you || entries.find(e => e.isYou) || null;

  if (!entries.length) {
    podiumEl.innerHTML = "";
    listEl.innerHTML = `<div class="stat-sub">No attempts recorded yet for this test.</div>`;
    youEl.innerHTML = "";
    return;
  }

  const top3 = entries.slice(0, 3);
  const medals = ["🥇", "🥈", "🥉"];
  podiumEl.innerHTML = top3.map((e, idx) => `
    <div class="lb-podium-item ${e.isYou ? "is-you" : ""}" style="display:flex;justify-content:space-between;align-items:center;padding:0.45rem 0.65rem;border-radius:10px;background:var(--surface-alt);margin-bottom:0.4rem;">
      <div>
        <strong>${medals[idx]} ${esc(e.name)}</strong>
        <div class="stat-sub" style="margin:0;font-size:0.74rem;">${esc(e.accuracy ?? 0)}% acc &bull; ${formatTime(e.timeSec)}</div>
      </div>
      <strong>${esc(e.score)}</strong>
    </div>
  `).join("");

  const rest = entries.slice(3, 10);
  listEl.innerHTML = rest.map((e, idx) => `
    <div class="lb-row ${e.isYou ? "is-you" : ""}" style="display:flex;justify-content:space-between;align-items:center;padding:0.4rem 0.5rem;border-bottom:1px solid var(--border);font-size:0.84rem;">
      <span><strong>#${e.rank ?? idx + 4}</strong> ${esc(e.name)}</span>
      <span><strong>${esc(e.score)}</strong> <span class="stat-sub">(${esc(e.accuracy ?? 0)}%)</span></span>
    </div>
  `).join("");

  if (you) {
    const pctText = you.percentile != null ? ` &bull; Top ${Math.max(1, 100 - you.percentile)}%` : "";
    youEl.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;padding:0.55rem 0.7rem;border-radius:10px;background:var(--primary-soft);color:var(--primary);font-size:0.84rem;">
        <span><strong>Your Rank: #${esc(you.rank ?? "-")}</strong>${pctText}</span>
        <strong>${esc(you.score)}</strong>
      </div>
    `;
  } else {
    youEl.innerHTML = `<div class="stat-sub">Complete this test to see your rank.</div>`;
  }
}

/* ───────── Timer & CBT Exam Logic ───────── */
function startTimer() {
  stopTimer();
  const timerEl = document.getElementById("timerDisplay");
  const tick = () => {
    timerEl.textContent = formatTime(state.remainingSeconds);
    timerEl.classList.toggle("low", state.remainingSeconds <= 300);
    if (state.remainingSeconds <= 0) {
      submitMock(true);
      return;
    }
    state.remainingSeconds -= 1;
    if (state.remainingSeconds % 5 === 0) saveActiveMock(state);
  };
  tick();
  timerId = setInterval(tick, 1000);
}

function stopTimer() {
  if (timerId) {
    clearInterval(timerId);
    timerId = null;
  }
}

function renderQuestion() {
  const q = state.questions[state.currentIndex];
  const userAns = state.answers[q.id] || "";
  const isMarked = state.marked.includes(q.id);

  document.getElementById("examTitle").textContent = state.title;
  document.getElementById("qCounter").textContent = `Question ${state.currentIndex + 1} of ${state.questions.length}`;
  document.getElementById("qSubject").textContent = `${q.subject} · ${q.topic}`;
  document.getElementById("qDifficulty").textContent = q.difficulty || "medium";
  document.getElementById("qText").innerHTML = formatRichText(q.question);

  const optsEl = document.getElementById("optionsList");
  optsEl.innerHTML = "";
  ["a", "b", "c", "d"].forEach(letter => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `opt-btn ${userAns === letter ? "selected" : ""}`;
    btn.innerHTML = `<span class="opt-key">${letter}</span><span>${esc(q.options?.[letter] || "")}</span>`;
    btn.onclick = () => {
      state.answers[q.id] = letter;
      saveActiveMock(state);
      renderQuestion();
      renderPalette();
    };
    optsEl.appendChild(btn);
  });

  const markBtn = document.getElementById("markBtn");
  markBtn.textContent = isMarked ? "Unmark Review" : "Mark for Review";
  document.getElementById("prevBtn").disabled = state.currentIndex === 0;
  document.getElementById("nextBtn").textContent =
    state.currentIndex === state.questions.length - 1 ? "Save" : "Save & Next";
}

function renderPalette() {
  const grid = document.getElementById("paletteGrid");
  grid.innerHTML = "";
  let ansCount = 0;

  state.questions.forEach((q, idx) => {
    const answered = Boolean(state.answers[q.id]);
    const marked = state.marked.includes(q.id);
    if (answered) ansCount += 1;

    const btn = document.createElement("button");
    btn.type = "button";
    let cls = "pal-btn";
    if (answered && marked) cls += " answered-marked";
    else if (answered) cls += " answered";
    else if (marked) cls += " marked";
    if (idx === state.currentIndex) cls += " current";

    btn.className = cls;
    btn.textContent = idx + 1;
    btn.onclick = () => {
      state.currentIndex = idx;
      saveActiveMock(state);
      renderQuestion();
      renderPalette();
    };
    grid.appendChild(btn);
  });

  document.getElementById("paletteSummary").textContent =
    `Answered: ${ansCount} / ${state.questions.length} · Marked: ${state.marked.length}`;
}

function submitMock(auto = false) {
  if (!auto && !confirm("Submit this mock test now?")) return;
  stopTimer();

  const summary = scoreMock(state.questions, state.answers);
  const timeTakenSec = Math.max(1, state.durationMinutes * 60 - state.remainingSeconds);

  addHistoryEntry({
    mockId: state.mockId,
    mockKey: state.mockKey || `preset:${state.presetKey || "full_150"}`,
    title: state.title,
    date: new Date().toISOString(),
    timeTakenSec,
    ...summary,
  });

  if (recordMockBest) {
    recordMockBest(state.mockKey || `preset:${state.presetKey || "full_150"}`, {
      score: summary.netScore,
      maxMarks: summary.maxMarks,
      accuracy: summary.accuracy,
      timeSec: timeTakenSec,
      date: new Date().toISOString(),
    });
  }

  markQuestionIdsUsed(state.questions.map(q => q.id));
  clearActiveMock();

  renderResult(summary, state.questions, state.answers, state.marked);
  showView(resultView);
}

function renderResult(summary, questions, answers, marked) {
  document.getElementById("resScore").textContent = `${summary.netScore} / ${summary.maxMarks}`;
  document.getElementById("resAccuracy").textContent = `${summary.accuracy}%`;
  document.getElementById("resBreakdown").textContent = `${summary.correct} C · ${summary.wrong} W · ${summary.skipped} S`;
  document.getElementById("resUkSplit").textContent = `UK: ${summary.uk.score}/${summary.uk.total} · GS: ${summary.general.score}/${summary.general.total}`;

  const subjEl = document.getElementById("subjectBreakdown");
  subjEl.innerHTML = Object.entries(summary.bySubject)
    .map(([subj, d]) => {
      const pct = d.total ? Math.round((d.correct / d.total) * 100) : 0;
      return `
        <div style="margin-bottom:0.75rem;">
          <div style="display:flex;justify-content:space-between;font-size:0.9rem;">
            <strong>${esc(subj)}</strong>
            <span>${d.correct}/${d.total} correct (${d.score.toFixed(2)} marks)</span>
          </div>
          <div class="bar-track"><div class="bar-fill" style="width:${pct}%"></div></div>
        </div>`;
    })
    .join("");

  const renderReviewList = (filter) => {
    const listEl = document.getElementById("reviewList");
    const filtered = questions
      .map((q, i) => ({ q, i, userAns: answers[q.id] || "", isMarked: marked.includes(q.id) }))
      .filter(item => {
        if (filter === "wrong") return item.userAns && item.userAns !== item.q.answer;
        if (filter === "correct") return item.userAns === item.q.answer;
        if (filter === "skipped") return !item.userAns;
        if (filter === "marked") return item.isMarked;
        return true;
      });

    listEl.innerHTML = filtered.length
      ? filtered
          .map(({ q, i, userAns }) => {
            const status = !userAns
              ? `<span class="badge">Unattempted</span>`
              : userAns === q.answer
              ? `<span class="badge badge-green">Correct (+1)</span>`
              : `<span class="badge badge-red">Wrong (-0.25)</span>`;
            const optsHtml = ["a", "b", "c", "d"]
              .map(l => {
                let c = "";
                if (l === q.answer) c = "correct";
                else if (l === userAns && userAns !== q.answer) c = "wrong";
                return `<div class="opt-btn ${c}" style="cursor:default;"><span class="opt-key">${l}</span><span>${esc(q.options?.[l] || "")}</span></div>`;
              })
              .join("");
            return `
              <div class="card mb-2">
                <div class="q-meta">
                  <strong>Q${i + 1}.</strong> ${status}
                  <span class="badge badge-blue">${esc(q.subject)} · ${esc(q.topic)}</span>
                  ${q.exam ? `<span class="badge">${esc(q.exam)} ${esc(q.year || "")}</span>` : ""}
                </div>
                <div class="q-text">${formatRichText(q.question)}</div>
                <div class="options-list">${optsHtml}</div>
                <div class="explanation-box"><strong>Explanation:</strong><br>${formatRichText(q.explanation || "No explanation available.")}</div>
              </div>`;
          })
          .join("")
      : `<div class="card">No questions match this filter.</div>`;
  };

  renderReviewList("all");
  document.querySelectorAll("[data-review-filter]").forEach(btn => {
    btn.onclick = () => renderReviewList(btn.dataset.reviewFilter);
  });
}

/* ───────── Launchers ───────── */
async function launchMock(presetKey) {
  statusMsg.textContent = "Assembling your mock paper from topic banks...";
  try {
    const paper = await buildMockPaper(presetKey);
    state = {
      ...paper,
      mockKey: `preset:${paper.presetKey || presetKey}`,
      currentIndex: 0,
      answers: {},
      marked: [],
      remainingSeconds: paper.durationMinutes * 60,
    };
    saveActiveMock(state);
    statusMsg.textContent = "";
    showView(examView);
    renderQuestion();
    renderPalette();
    startTimer();
  } catch (err) {
    statusMsg.textContent = `Error: ${err.message}`;
  }
}

async function launchSubjectMock(subjectName) {
  statusMsg.textContent = `Building ${subjectName} subject test...`;
  try {
    if (!manifest) manifest = await loadManifest();
    const subj = manifest.subjects.find(s => s.subject === subjectName);
    if (!subj) throw new Error(`Subject "${subjectName}" not found in manifest.`);

    let pool = await loadJsonFile(subj.file, false);
    if (!pool.length) pool = await loadJsonFile(subj.file, true);
    const picked = shuffle(pool).slice(0, 50);
    if (!picked.length) throw new Error(`No questions available for ${subjectName}.`);

    const durationMinutes = Math.max(10, Math.round(picked.length * 0.75));
    state = {
      mockId: `subject-${Date.now()}`,
      mockKey: `subject:${subjectName}`,
      presetKey: null,
      title: `${subjectName} — Subject Mock (${picked.length} Qs)`,
      durationMinutes,
      questions: picked,
      currentIndex: 0,
      answers: {},
      marked: [],
      remainingSeconds: durationMinutes * 60,
    };
    saveActiveMock(state);
    statusMsg.textContent = "";
    showView(examView);
    renderQuestion();
    renderPalette();
    startTimer();
  } catch (err) {
    statusMsg.textContent = `Error: ${err.message}`;
  }
}

/* ───────── Bind UI Events ───────── */
document.querySelectorAll("[data-preset]").forEach(btn => {
  btn.onclick = () => launchMock(btn.dataset.preset);
});

document.getElementById("prevBtn").onclick = () => {
  if (state.currentIndex > 0) {
    state.currentIndex -= 1;
    saveActiveMock(state);
    renderQuestion();
    renderPalette();
  }
};

document.getElementById("nextBtn").onclick = () => {
  if (state.currentIndex < state.questions.length - 1) {
    state.currentIndex += 1;
    saveActiveMock(state);
    renderQuestion();
    renderPalette();
  }
};

document.getElementById("clearBtn").onclick = () => {
  const q = state.questions[state.currentIndex];
  delete state.answers[q.id];
  saveActiveMock(state);
  renderQuestion();
  renderPalette();
};

document.getElementById("markBtn").onclick = () => {
  const q = state.questions[state.currentIndex];
  const idx = state.marked.indexOf(q.id);
  if (idx >= 0) state.marked.splice(idx, 1);
  else state.marked.push(q.id);
  saveActiveMock(state);
  renderQuestion();
  renderPalette();
};

document.getElementById("submitBtn").onclick = () => submitMock(false);

// Check for saved active mock on load
const existing = loadActiveMock();
if (existing && existing.questions?.length) {
  resumeBanner.classList.remove("hidden");
  document.getElementById("resumeTitle").textContent = `${existing.title} (${formatTime(existing.remainingSeconds)} left)`;
  document.getElementById("resumeBtn").onclick = () => {
    state = existing;
    showView(examView);
    renderQuestion();
    renderPalette();
    startTimer();
  };
  document.getElementById("discardBtn").onclick = () => {
    clearActiveMock();
    resumeBanner.classList.add("hidden");
  };
}

// Initialize Subject Tests catalog & Leaderboard
initSetupCatalog();

// Auto-launch if ?preset=... or ?subject=... is passed (and no active mock)
const params = new URLSearchParams(location.search);
const urlPreset = params.get("preset");
const urlSubject = params.get("subject");
if (!(existing && existing.questions?.length)) {
  if (urlPreset) launchMock(urlPreset);
  else if (urlSubject) launchSubjectMock(urlSubject);
}