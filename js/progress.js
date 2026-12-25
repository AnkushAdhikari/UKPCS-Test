import { loadManifest } from "./data.js";
import { getHistory, getMockBests, getUsedQuestionIds } from "./storage.js";

const SET_SIZE = 50;

const canAnimate = () =>
  typeof window.gsap !== "undefined" &&
  !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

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

function setCountTarget(id, value, { decimals = 0, suffix = "" } = {}) {
  const el = document.getElementById(id);
  if (!el) return null;
  el.dataset.target = String(value);
  el.dataset.decimals = String(decimals);
  el.dataset.suffix = suffix;
  el.textContent = `${Number(value).toFixed(decimals)}${suffix}`;
  return el;
}

async function render() {
  const history = getHistory();
  const bests = getMockBests ? getMockBests() : {};
  const used = getUsedQuestionIds();

  const countEls = [];
  const usedEl = setCountTarget("statUsed", used.size);
  if (usedEl) countEls.push(usedEl);
  document.getElementById("statAttempts").textContent = `${history.length} Runs`;

  if (history.length) {
    const avg = (history.reduce((s, h) => s + (Number(h.netScore) || 0), 0) / history.length).toFixed(2);
    const best = Math.max(...history.map(h => Number(h.netScore) || 0));
    const acc = Math.round(history.reduce((s, h) => s + (Number(h.accuracy) || 0), 0) / history.length);
    const bestEl = setCountTarget("perfBest", best, { decimals: 2 });
    const accEl = setCountTarget("perfAcc", acc, { suffix: "%" });
    if (bestEl) countEls.push(bestEl);
    if (accEl) countEls.push(accEl);
    document.getElementById("perfAvgSub").textContent = `Avg net: ${avg}`;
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

  // Animate KPI counters, subject accuracy bars, and history rows
  if (canAnimate()) {
    window.MockMotion?.countUp(countEls, { duration: 0.85 });

    const subjBars = subjEl.querySelectorAll(".bar-fill");
    if (subjBars.length) {
      window.gsap.from(subjBars, {
        scaleX: 0,
        transformOrigin: "left center",
        duration: 0.75,
        stagger: 0.06,
        ease: "power2.out",
        clearProps: "transform",
      });
    }

    if (history.length) {
      window.gsap.from(tbody.querySelectorAll("tr"), {
        y: 12,
        opacity: 0,
        duration: 0.32,
        stagger: 0.035,
        ease: "power2.out",
        clearProps: "transform,opacity",
      });
    }
  }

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
    const totalPct = totalSets ? Math.round((doneSets / totalSets) * 100) : 0;
    const pctEl = setCountTarget("statPct", totalPct, { suffix: "%" });

    if (canAnimate()) {
      if (pctEl) window.MockMotion?.countUp([pctEl], { duration: 0.8 });
      const covBars = covEl.querySelectorAll(".bar-fill");
      if (covBars.length) {
        window.gsap.from(covBars, {
          scaleX: 0,
          transformOrigin: "left center",
          duration: 0.75,
          stagger: 0.05,
          ease: "power2.out",
          clearProps: "transform",
        });
      }
    }
  } catch (err) {
    covEl.innerHTML = `<div class="stat-sub">Could not load syllabus data: ${esc(err.message)}</div>`;
  }
}

render();