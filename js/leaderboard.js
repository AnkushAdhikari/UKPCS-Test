// UKPCS-Test/js/leaderboard.js
import {
  fetchManifestCloud,
  fetchLeaderboardCloud,
  updateLeaderboardPrefsCloud,
  waitForAuth,
  makeSafeSetKey,
} from "./cloud.js";

const SET_SIZE = 50;
const LB_PREFS_KEY = "ukpcs_lb_prefs_v1";

// Theme switch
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

const fmtTime = sec => {
  const s = Math.max(0, Math.floor(sec || 0));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};

function loadPrefs(user) {
  try {
    const p = JSON.parse(localStorage.getItem(LB_PREFS_KEY) || "null");
    const u = JSON.parse(localStorage.getItem("ukpcs_user_v1") || "null");
    return {
      name: p?.displayName || p?.name || user?.displayName || u?.name || "Aspirant",
      optOut: Boolean(p?.optOut),
    };
  } catch {
    return { name: user?.displayName || "Aspirant", optOut: false };
  }
}

let range = "week";
const selectEl = document.getElementById("lbTopicSelect");

async function init() {
  const user = await waitForAuth();
  const prefs = loadPrefs(user);
  document.getElementById("lbNameInput").value = prefs.name;
  document.getElementById("lbOptOut").checked = prefs.optOut;

  document.getElementById("lbSavePrefs").onclick = async () => {
    const cleanName = document.getElementById("lbNameInput").value.trim() || "Aspirant";
    const optOut = document.getElementById("lbOptOut").checked;
    localStorage.setItem(LB_PREFS_KEY, JSON.stringify({ name: cleanName, displayName: cleanName, optOut }));
    await updateLeaderboardPrefsCloud({ displayName: cleanName, optOut });
    render();
  };

  document.querySelectorAll("[data-lb-range]").forEach(btn => {
    btn.onclick = () => {
      range = btn.dataset.lbRange;
      document.querySelectorAll("[data-lb-range]").forEach(b => {
        const active = b.dataset.lbRange === range;
        b.classList.toggle("btn-emerald", active);
        b.classList.toggle("btn-outline", !active);
      });
      render();
    };
  });

  try {
    const manifest = await fetchManifestCloud();
    const opts = [`<option value="overall">Overall — All Completed Sets</option>`];
    manifest.subjects.forEach(s => {
      s.topics.forEach(t => {
        const total = t.count || 0;
        const n = t.numSets || Math.max(1, Math.ceil(total / SET_SIZE));
        for (let i = 0; i < n; i++) {
          const safeKey = (t.setKeys && t.setKeys[i]) || makeSafeSetKey(t.file, i + 1);
          opts.push(`<option value="${esc(safeKey)}">${esc(s.subject)} — ${esc(t.topic)}${n > 1 ? ` (Set ${i + 1})` : ""}</option>`);
        }
      });
    });
    selectEl.innerHTML = opts.join("");

    // Auto-select ?set=... when opened from a submitted paper
    const urlSet = new URLSearchParams(window.location.search).get("set");
    if (urlSet && selectEl.querySelector(`option[value="${CSS.escape(urlSet)}"]`)) {
      selectEl.value = urlSet;
    }

    selectEl.onchange = render;
    render();
  } catch (err) {
    document.getElementById("lbTableBody").innerHTML =
      `<tr><td colspan="5" style="color:var(--muted);">Could not load leaderboard: ${esc(err.message)}</td></tr>`;
  }
}

async function render() {
  const key = selectEl.value || "overall";
  const isOverall = key === "overall";
  const podiumEl = document.getElementById("lbPodium");
  const youEl = document.getElementById("lbYou");
  const tbody = document.getElementById("lbTableBody");

  tbody.innerHTML = `<tr><td colspan="5" style="color:var(--muted);">Loading live rankings...</td></tr>`;

  const res = await fetchLeaderboardCloud(key, range);

  if (res.requiresAuth) {
    podiumEl.innerHTML = "";
    youEl.innerHTML = `<div class="card stat-sub">Sign in to view live rankings and claim your spot. <a href="login.html" style="color:var(--primary);font-weight:700;">Sign In &rarr;</a></div>`;
    tbody.innerHTML = `<tr><td colspan="5" style="color:var(--muted);">Sign in required to load live leaderboard entries.</td></tr>`;
    return;
  }

  const entries = res.entries || [];
  const meUid = res.userEntry?.uid || null;

  const classes = ["grad-kpi indigo", "grad-kpi sky", "card"];
  const rankLabels = ["Rank #1", "Rank #2", "Rank #3"];
  podiumEl.innerHTML = entries.slice(0, 3).map((e, i) => {
    const isYou = meUid && e.uid === meUid;
    const score = Number(isOverall ? e.totalNetScore : e.netScore) || 0;
    const acc = Math.round(Number(isOverall ? e.avgAccuracy : e.accuracy) || 0);
    const meta = isOverall ? `${e.setsCompleted || 0} sets` : `Time: ${fmtTime(e.timeTakenSec)}`;
    return `
      <div class="${classes[i]}" data-rank="${i + 1}" style="min-height:132px;display:flex;flex-direction:column;justify-content:space-between;">
        <div class="grad-kpi-top">
          <span class="${i < 2 ? "grad-kpi-label" : "stat-label"}">${rankLabels[i]}${isYou ? " (You)" : ""}</span>
          <span class="${i < 2 ? "grad-kpi-chip" : "badge badge-blue"}">${esc(acc)}% acc</span>
        </div>
        <div class="${i < 2 ? "grad-kpi-val" : "stat-value"}" style="font-size:1.5rem;">${esc(e.displayName || "Aspirant")}</div>
        <div class="${i < 2 ? "grad-kpi-sub" : "stat-sub"}">Score: <strong class="podium-score" data-target="${esc(score.toFixed(2))}" data-decimals="2">${esc(score.toFixed(2))}</strong> &bull; ${esc(meta)}</div>
      </div>
    `;
  }).join("");

  const prefs = loadPrefs(null);
  if (prefs.optOut) {
    youEl.innerHTML = `<div class="card stat-sub">Your profile is currently hidden from public rankings.</div>`;
  } else if (res.userRank && res.userEntry) {
    const myScore = Number(isOverall ? res.userEntry.totalNetScore : res.userEntry.netScore) || 0;
    const myAcc = Math.round(Number(isOverall ? res.userEntry.avgAccuracy : res.userEntry.accuracy) || 0);
    youEl.innerHTML = `
      <div class="card" style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:0.75rem;border-left:4px solid var(--primary);">
        <div>
          <span class="badge badge-blue">Your Standing</span>
          <strong style="margin-left:0.5rem;">Rank #${esc(res.userRank)} of ${esc(res.totalRanked)}</strong>
          <span class="stat-sub" style="margin-left:0.5rem;">${esc(res.percentile)}th Percentile</span>
        </div>
        <div><strong>${esc(myScore.toFixed(2))}</strong> <span class="stat-sub">&bull; ${esc(myAcc)}% acc</span></div>
      </div>`;
  } else {
    youEl.innerHTML = `<div class="card stat-sub">Complete this set to see your live rank on the leaderboard.</div>`;
  }

  if (!entries.length) {
    tbody.innerHTML = `<tr><td colspan="5" style="color:var(--muted);">No ranked attempts yet for this selection. Submit this set to claim #1!</td></tr>`;
    return;
  }

  tbody.innerHTML = entries.slice(0, 100).map(e => {
    const isYou = meUid && e.uid === meUid;
    const score = Number(isOverall ? e.totalNetScore : e.netScore) || 0;
    const acc = Math.round(Number(isOverall ? e.avgAccuracy : e.accuracy) || 0);
    const col5 = isOverall ? `${e.setsCompleted || 0} sets` : fmtTime(e.timeTakenSec);
    return `
      <tr class="lb-row${isYou ? " is-you" : ""}" style="${isYou ? "background:var(--primary-soft);font-weight:700;" : ""}">
        <td><strong>#${esc(e.rank)}</strong></td>
        <td>${esc(e.displayName || "Aspirant")} ${isYou ? `<span class="badge badge-blue">You</span>` : ""}</td>
        <td><strong>${esc(score.toFixed(2))}</strong></td>
        <td>${esc(acc)}%</td>
        <td>${esc(col5)}</td>
      </tr>
    `;
  }).join("");

  // Trigger GSAP podium rise, score count-up, and staggered row reveal
  if (window.gsap) {
    window.gsap.killTweensOf("#lbPodium [data-rank], #lbTableBody .lb-row, #lbYou > .card");
  }
  window.MockMotion?.animatePodium({
    rank3: '#lbPodium [data-rank="3"]',
    rank2: '#lbPodium [data-rank="2"]',
    rank1: '#lbPodium [data-rank="1"]',
    scores: "#lbPodium .podium-score",
    rows: "#lbTableBody .lb-row",
    youRow: "#lbTableBody .lb-row.is-you",
  });
  if (
    window.gsap &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches &&
    youEl.firstElementChild
  ) {
    window.gsap.from(youEl.firstElementChild, {
      y: 12,
      opacity: 0,
      duration: 0.4,
      delay: 0.25,
      ease: "power2.out",
      clearProps: "transform,opacity",
    });
  }
}

init();