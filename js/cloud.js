// UKPCS-Test/js/cloud.js (Crash-proof dynamic Firebase loader)
const FB_VER = "10.14.1";
const SET_SIZE = 50;

let _fbCache = undefined;
let _sdkCache = null;

async function getFirebase() {
  if (_fbCache !== undefined) return _fbCache;
  try {
    const mod = await import("./firebase.js");
    if (!mod?.auth || !mod?.db) {
      console.warn("js/firebase.js must export { auth, db }. Falling back to local ./data/.");
      _fbCache = null;
      return null;
    }
    _fbCache = { auth: mod.auth, db: mod.db };
    return _fbCache;
  } catch (err) {
    console.warn("Could not load ./js/firebase.js, falling back to local ./data/:", err.message);
    _fbCache = null;
    return null;
  }
}

async function getSdks() {
  if (_sdkCache) return _sdkCache;
  const [authSdk, fsSdk] = await Promise.all([
    import(`https://www.gstatic.com/firebasejs/${FB_VER}/firebase-auth.js`),
    import(`https://www.gstatic.com/firebasejs/${FB_VER}/firebase-firestore.js`),
  ]);
  _sdkCache = { authSdk, fsSdk };
  return _sdkCache;
}

export function makeSafeSetKey(topicFile, setNum) {
  const clean = String(topicFile)
    .replace(/\.json$/i, "")
    .replace(/[^a-zA-Z0-9_-]+/g, "_")
    .replace(/^_+|_+$/g, "");
  return `${clean}__set${setNum}`;
}

export async function waitForAuth() {
  const fb = await getFirebase();
  if (!fb) return null;
  if (fb.auth.currentUser) return fb.auth.currentUser;
  const { authSdk } = await getSdks();
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(null), 2500);
    const unsub = authSdk.onAuthStateChanged(fb.auth, (u) => {
      clearTimeout(timer);
      unsub();
      resolve(u || null);
    });
  });
}

export function getLocalPrefs() {
  try {
    return JSON.parse(localStorage.getItem("ukpcs_lb_prefs_v1") || "{}");
  } catch {
    return {};
  }
}

export function saveLocalPrefs(prefs) {
  const merged = { ...getLocalPrefs(), ...prefs };
  localStorage.setItem("ukpcs_lb_prefs_v1", JSON.stringify(merged));
  return merged;
}

export function getDisplayName(user) {
  const prefs = getLocalPrefs();
  if (prefs.displayName && prefs.displayName.trim()) return prefs.displayName.trim();
  if (prefs.name && prefs.name.trim()) return prefs.name.trim();
  if (user?.displayName) return user.displayName;
  if (user?.email) return user.email.split("@")[0];
  return "Aspirant";
}

export async function fetchManifestCloud() {
  const fb = await getFirebase();
  const user = fb ? await waitForAuth() : null;
  if (fb && user) {
    const { fsSdk } = await getSdks();
    const snap = await fsSdk.getDoc(fsSdk.doc(fb.db, "meta", "manifest"));
    if (snap.exists()) return snap.data();
  }
  // If on live site and not signed in, redirect straight to login.html
  if (fb && !user && !["localhost", "127.0.0.1"].includes(location.hostname)) {
    const next = location.pathname.split("/").pop() + location.search;
    location.href = `login.html?next=${encodeURIComponent(next || "index.html")}`;
    return new Promise(() => {});
  }
  const res = await fetch("./data/manifest.json", { cache: "no-store" });
  if (!res.ok) throw new Error("Please sign in via login.html to load the question bank.");
  return res.json();
}
export async function fetchQuestionSetCloud(setKey, topicFile, setNum) {
  const fb = await getFirebase();
  const user = fb ? await waitForAuth() : null;
  if (fb && user) {
    try {
      const { fsSdk } = await getSdks();
      const snap = await fsSdk.getDoc(fsSdk.doc(fb.db, "question_sets", setKey));
      if (snap.exists()) return snap.data().questions || [];
    } catch (err) {
      console.warn("Firestore set fallback to local:", err.message);
    }
  }
  const res = await fetch(`./data/${topicFile}`, { cache: "no-store" });
  if (!res.ok) throw new Error("Sign in required to load this question set.");
  const raw = await res.json();
  const list = Array.isArray(raw) ? raw : raw.questions || [];
  return list.slice((setNum - 1) * SET_SIZE, setNum * SET_SIZE);
}

function compareEntries(a, b, isOverall) {
  const scoreA = Number(isOverall ? a.totalNetScore : a.netScore) || 0;
  const scoreB = Number(isOverall ? b.totalNetScore : b.netScore) || 0;
  if (scoreB !== scoreA) return scoreB - scoreA;
  const accA = Number(isOverall ? a.avgAccuracy : a.accuracy) || 0;
  const accB = Number(isOverall ? b.avgAccuracy : b.accuracy) || 0;
  if (accB !== accA) return accB - accA;
  return (Number(a.timeTakenSec) || 999999) - (Number(b.timeTakenSec) || 999999);
}

function getMondayStartMs() {
  const now = new Date();
  const day = now.getDay();
  const diffToMon = day === 0 ? -6 : 1 - day;
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + diffToMon, 0, 0, 0, 0).getTime();
}

function toMs(ts) {
  if (!ts) return 0;
  if (typeof ts.toMillis === "function") return ts.toMillis();
  const t = new Date(ts).getTime();
  return Number.isNaN(t) ? 0 : t;
}

export async function fetchLeaderboardCloud(boardKey = "overall", timeframe = "all") {
  const fb = await getFirebase();
  const user = fb ? await waitForAuth() : null;
  if (!fb || !user) {
    return { requiresAuth: true, entries: [], userEntry: null, userRank: null, totalRanked: 0, percentile: null };
  }

  const { fsSdk } = await getSdks();
  const isOverall = boardKey === "overall";
  const q = fsSdk.query(
    fsSdk.collection(fb.db, "leaderboard", boardKey, "entries"),
    fsSdk.where("optOut", "==", false)
  );
  const snap = await fsSdk.getDocs(q);
  const weekCutoff = timeframe === "week" ? getMondayStartMs() : 0;

  const entries = [];
  snap.forEach((d) => {
    const data = d.data();
    if (timeframe === "week" && toMs(data.updatedAt) < weekCutoff) return;
    entries.push({ uid: d.id, ...data });
  });

  entries.sort((a, b) => compareEntries(a, b, isOverall));

  let userRank = null;
  let userEntry = null;
  entries.forEach((e, idx) => {
    e.rank = idx + 1;
    if (e.uid === user.uid) {
      userRank = idx + 1;
      userEntry = e;
    }
  });

  const totalRanked = entries.length;
  const percentile =
    userRank && totalRanked > 0
      ? Math.max(1, Math.round((1 - (userRank - 1) / totalRanked) * 100))
      : null;

  return { requiresAuth: false, entries, userEntry, userRank, totalRanked, percentile };
}

export async function submitSetAttemptCloud(payload) {
  const fb = await getFirebase();
  const user = fb ? await waitForAuth() : null;
  if (!fb || !user) return { synced: false, requiresAuth: true };

  const { fsSdk } = await getSdks();
  const { setKey, subject, topic, setNumber, netScore, accuracy, correct, wrong, unattempted, total, timeTakenSec } = payload;
  const prefs = getLocalPrefs();
  const displayName = getDisplayName(user);
  const optOut = Boolean(prefs.optOut);

  await fsSdk.addDoc(fsSdk.collection(fb.db, "users", user.uid, "attempts"), {
    setKey, subject, topic, setNumber, netScore, accuracy, correct, wrong, unattempted, total, timeTakenSec,
    createdAt: fsSdk.serverTimestamp(),
  });

  const setEntryRef = fsSdk.doc(fb.db, "leaderboard", setKey, "entries", user.uid);
  const existingSnap = await fsSdk.getDoc(setEntryRef);
  const prev = existingSnap.exists() ? existingSnap.data() : null;

  const isBetter =
    !prev ||
    netScore > (Number(prev.netScore) || -999) ||
    (netScore === Number(prev.netScore) && accuracy > (Number(prev.accuracy) || 0)) ||
    (netScore === Number(prev.netScore) && accuracy === Number(prev.accuracy) && timeTakenSec < (Number(prev.timeTakenSec) || 999999));

  const nextEntry = isBetter
    ? { uid: user.uid, displayName, optOut, netScore, accuracy, timeTakenSec, attemptsCount: (prev?.attemptsCount || 0) + 1, updatedAt: fsSdk.serverTimestamp() }
    : { ...prev, displayName, optOut, attemptsCount: (prev?.attemptsCount || 0) + 1 };

  await fsSdk.setDoc(setEntryRef, nextEntry, { merge: true });

  let bests = {};
  try { bests = JSON.parse(localStorage.getItem("ukpcs_mock_bests_v1") || "{}"); } catch {}
  const vals = Object.values(bests);
  const setsCompleted = Math.max(1, vals.length);
  const totalNetScore = vals.length
    ? Number(vals.reduce((s, b) => s + (Number(b.netScore ?? b.bestScore ?? 0)), 0).toFixed(2))
    : netScore;
  const avgAccuracy = vals.length
    ? Math.round(vals.reduce((s, b) => s + (Number(b.accuracy ?? 0)), 0) / vals.length)
    : accuracy;

  await fsSdk.setDoc(
    fsSdk.doc(fb.db, "leaderboard", "overall", "entries", user.uid),
    { uid: user.uid, displayName, optOut, totalNetScore, setsCompleted, avgAccuracy, updatedAt: fsSdk.serverTimestamp() },
    { merge: true }
  );

  const board = await fetchLeaderboardCloud(setKey, "all");
  return { synced: true, isNewBest: isBetter, optOut, ...board };
}

export async function updateLeaderboardPrefsCloud({ displayName, optOut }) {
  const cleanName = (displayName || "").trim() || "Aspirant";
  saveLocalPrefs({ name: cleanName, displayName: cleanName, optOut: Boolean(optOut) });

  const fb = await getFirebase();
  const user = fb ? await waitForAuth() : null;
  if (!fb || !user) return;

  const { fsSdk } = await getSdks();
  await fsSdk.setDoc(fsSdk.doc(fb.db, "users", user.uid), { displayName: cleanName, optOut: Boolean(optOut), updatedAt: fsSdk.serverTimestamp() }, { merge: true });
  await fsSdk.setDoc(fsSdk.doc(fb.db, "leaderboard", "overall", "entries", user.uid), { displayName: cleanName, optOut: Boolean(optOut), updatedAt: fsSdk.serverTimestamp() }, { merge: true });
}

export function renderInstantLeaderboardCard(container, setKey, setTitle, result) {
  if (!container) return;
  const esc = (s) =>
    String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  if (!result || result.requiresAuth) {
    container.innerHTML = `
      <div class="card mt-2">
        <div style="display:flex; align-items:center; justify-content:space-between; gap:0.75rem; flex-wrap:wrap;">
          <div>
            <div class="stat-label">Live Set Leaderboard</div>
            <p style="margin:0.25rem 0 0; font-size:0.85rem; color:var(--muted);">
              Sign in to post your score and see your live rank for <strong>${esc(setTitle)}</strong>.
            </p>
          </div>
          <a href="login.html" class="btn btn-primary btn-sm">Sign In</a>
        </div>
      </div>`;
    return;
  }

  const top5 = (result.entries || []).slice(0, 5);
  const inTop5 = result.userEntry && top5.some((e) => e.uid === result.userEntry.uid);
  const rows = [...top5];
  if (result.userEntry && !inTop5) rows.push(result.userEntry);

  const rankBadge = result.optOut
    ? "Hidden from public rankings"
    : result.userRank
      ? `Rank #${result.userRank} of ${result.totalRanked} &bull; ${result.percentile}th Percentile`
      : `${result.totalRanked} ranked`;

  container.innerHTML = `
    <div class="card mt-2" aria-live="polite">
      <div style="display:flex; align-items:center; justify-content:space-between; gap:0.75rem; flex-wrap:wrap; margin-bottom:0.85rem;">
        <div>
          <div class="stat-label">Live Set Leaderboard &mdash; ${esc(setTitle)}</div>
          <div style="font-size:1.05rem; font-weight:800; color:var(--text); margin-top:0.2rem;">
            ${rankBadge}${result.isNewBest ? ' <span class="badge badge-green" style="margin-left:0.4rem;">New Best</span>' : ""}
          </div>
        </div>
        <a href="leaderboard.html?set=${encodeURIComponent(setKey)}" class="btn btn-outline btn-sm">
          View Full Set Leaderboard &rarr;
        </a>
      </div>

      <div style="overflow-x:auto;">
        <table style="width:100%; border-collapse:collapse; font-size:0.84rem;">
          <thead>
            <tr style="border-bottom:1px solid var(--border); color:var(--muted); text-align:left; font-size:0.72rem; text-transform:uppercase;">
              <th style="padding:0.45rem 0.5rem;">Rank</th>
              <th style="padding:0.45rem 0.5rem;">Candidate</th>
              <th style="padding:0.45rem 0.5rem;">Net Score</th>
              <th style="padding:0.45rem 0.5rem;">Accuracy</th>
              <th style="padding:0.45rem 0.5rem;">Time</th>
            </tr>
          </thead>
          <tbody>
            ${rows.map((r) => {
              const isMe = result.userEntry && r.uid === result.userEntry.uid;
              const mins = Math.floor((Number(r.timeTakenSec) || 0) / 60);
              const secs = String((Number(r.timeTakenSec) || 0) % 60).padStart(2, "0");
              return `
                <tr style="border-bottom:1px solid var(--border); ${isMe ? "background:var(--primary-soft); font-weight:700;" : ""}">
                  <td style="padding:0.55rem 0.5rem; font-variant-numeric:tabular-nums;">#${r.rank}</td>
                  <td style="padding:0.55rem 0.5rem;">${esc(r.displayName || "Aspirant")}${isMe ? ' <span class="badge badge-blue">You</span>' : ""}</td>
                  <td style="padding:0.55rem 0.5rem; font-variant-numeric:tabular-nums; font-weight:700;">${Number(r.netScore || 0).toFixed(2)}</td>
                  <td style="padding:0.55rem 0.5rem; font-variant-numeric:tabular-nums;">${Math.round(Number(r.accuracy || 0))}%</td>
                  <td style="padding:0.55rem 0.5rem; font-variant-numeric:tabular-nums; color:var(--muted);">${mins}m ${secs}s</td>
                </tr>`;
            }).join("")}
          </tbody>
        </table>
      </div>
    </div>`;
}