import { loadManifest } from "./data.js";
import { getMockBests, getUsedQuestionIds } from "./storage.js";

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
  const bests = getMockBests ? getMockBests() : {};
  const used = getUsedQuestionIds();
  document.getElementById("statUsed").textContent = used.size;

  const listEl = document.getElementById("coverageList");
  try {
    const manifest = await loadManifest();
    let totalSets = 0;
    let doneSets = 0;

    listEl.innerHTML = manifest.subjects.map(s => {
      let sTotal = 0;
      let sDone = 0;

      s.topics.forEach(t => {
        const numSets = Math.max(1, Math.ceil((t.count || 0) / SET_SIZE));
        sTotal += numSets;
        for (let i = 1; i <= numSets; i++) {
          if (bests[`topic:${s.subject}:::${t.topic}:::set${i}`]) sDone++;
        }
      });

      totalSets += sTotal;
      doneSets += sDone;
      const pct = sTotal ? Math.round((sDone / sTotal) * 100) : 0;

      return `
        <div style="margin-bottom:0.95rem;">
          <div style="display:flex;justify-content:space-between;font-size:0.9rem;">
            <strong>${esc(s.subject)}</strong>
            <span>${sDone} / ${sTotal} sets (${pct}%)</span>
          </div>
          <div class="bar-track"><div class="bar-fill" style="width:${pct}%"></div></div>
        </div>
      `;
    }).join("");

    document.getElementById("statTopics").textContent = `${doneSets} / ${totalSets} sets`;
    document.getElementById("statPct").textContent = `${totalSets ? Math.round((doneSets / totalSets) * 100) : 0}%`;
  } catch (err) {
    listEl.innerHTML = `<div class="stat-sub">Could not load syllabus data: ${esc(err.message)}</div>`;
  }
}

render();