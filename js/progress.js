import { loadManifest } from "./data.js";
import { getHistory, getMockBests, getUsedQuestionIds } from "./storage.js";

const SET_SIZE = 50;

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

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[c]));

async function render() {
  const history = getHistory();
  const bests = getMockBests ? getMockBests() : {};
  const used = getUsedQuestionIds();

  document.getElementById("statUsed").textContent = used.size;
  document.getElementById("statAttempts").textContent = `${history.length} Runs`;

  if (history.length) {
    const avg = (history.reduce((s, h) => s + (Number(h.netScore) || 0), 0) / history.length).toFixed(2);
    const best = Math.max(...history.map(h => Number(h.netScore) || 0)).toFixed(2);
    const acc = Math.round(history.reduce((s, h) => s + (Number(h.accuracy) || 0), 0) / history.length);
    document.getElementById("perfBest").textContent = best;
    document.getElementById("perfAvgSub").textContent = `Avg net: ${avg}`;
    document.getElementById("perfAcc").textContent = `${acc}%`;
  }

  // Subject-wise accuracy from attempts
  const bySubj = {};
  history.forEach(h => {
    if (!h.bySubject) return;
    Object.entries(h.bySubject).forEach(([subj, d]) => {
      if (!bySubj[subj]) bySubj[subj] = { correct: 0, total: 0 };
      bySubj[subj].correct += d.correct || 0;
      bySubj[subj].total += d.total || 0;
    });
  });

  const subjEl = document.getElementById("subjectPerf");
  const subjRows = Object.entries(bySubj);
  subjEl.innerHTML = subjRows.length
    ? subjRows.map(([subj, d]) => {
        const pct = d.total ? Math.round((d.correct / d.total) * 100) : 0;
        return `
          <div style="margin-bottom:0.9rem;">
            <div style="display:flex;justify-content:space-between;font-size:0.88rem;">
              <strong>${esc(subj)}</strong>
              <span>${d.correct}/${d.total} correct (${pct}%)</span>
            </div>
            <div class="bar-track"><div class="bar-fill" style="width:${pct}%"></div></div>
          </div>`;
      }).join("")
    : `<div class="stat-sub">Complete a 50-question set to see subject-wise accuracy.</div>`;

  // Attempt history table
  const tbody = document.getElementById("perfHistoryBody");
  tbody.innerHTML = history.length
    ? history.map(h => `
        <tr>
          <td><strong>${esc(h.title)}</strong></td>
          <td>${esc(new Date(h.date).toLocaleDateString())}</td>
          <td><strong>${esc(h.netScore)} / ${esc(h.maxMarks)}</strong></td>
          <td>${esc(h.accuracy)}%</td>
          <td>${Math.max(1, Math.round((h.timeTakenSec || 0) / 60))} min</td>
        </tr>`).join("")
    : `<tr><td colspan="5" style="color:var(--muted);">No attempts yet. Start any set from Topic-Based Questions.</td></tr>`;

  // Syllabus set coverage
  const covEl = document.getElementById("coverageList");
  try {
    const manifest = await loadManifest();
    let totalSets = 0, doneSets = 0;

    covEl.innerHTML = manifest.subjects.map(s => {
      let sTotal = 0, sDone = 0;
      s.topics.forEach(t => {
        const n = Math.max(1, Math.ceil((t.count || 0) / SET_SIZE));
        sTotal += n;
        for (let i = 1; i <= n; i++) {
          if (bests[`topic:${s.subject}:::${t.topic}:::set${i}`]) sDone++;
        }
      });
      totalSets += sTotal;
      doneSets += sDone;
      const pct = sTotal ? Math.round((sDone / sTotal) * 100) : 0;
      return `
        <div style="margin-bottom:0.9rem;">
          <div style="display:flex;justify-content:space-between;font-size:0.88rem;">
            <strong>${esc(s.subject)}</strong>
            <span>${sDone} / ${sTotal} sets (${pct}%)</span>
          </div>
          <div class="bar-track"><div class="bar-fill" style="width:${pct}%"></div></div>
        </div>`;
    }).join("");

    document.getElementById("statSets").textContent = `${doneSets} / ${totalSets}`;
    document.getElementById("statPct").textContent = `${totalSets ? Math.round((doneSets / totalSets) * 100) : 0}%`;
  } catch (err) {
    covEl.innerHTML = `<div class="stat-sub">Could not load syllabus data: ${esc(err.message)}</div>`;
  }
}

render();