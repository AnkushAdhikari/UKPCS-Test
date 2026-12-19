// Unified localStorage helpers for UKPCS-Test (index, practice, mock, progress)
const KEYS = {
  ACTIVE_MOCK: "ukpcs_active_mock_v1",
  HISTORY: "ukpcs_mock_history_v1",
  USED_IDS: "ukpcs_used_question_ids_v1",
  PRACTICE_STATS: "ukpcs_practice_stats_v1",
  DAILY_LOG: "ukpcs_daily_log_v1",
  TOPIC_STATS: "ukpcs_topic_stats_v1",
  LAST_POS: "ukpcs_last_pos_v1",
  WRONG_QUEUE: "ukpcs_wrong_queue_v1",
  BOOKMARKS: "ukpcs_bookmarks_v1",
  BESTS: "ukpcs_mock_bests_v1",
  LB_PREFS: "ukpcs_lb_prefs_v1",
  LB_SAMPLE: "ukpcs_lb_sample_v1",
};

const REVISION_DAYS = [1, 3, 7];

function safeRead(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function safeWrite(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}

export function localDateKey(d = new Date()) {
  const dt = d instanceof Date ? d : new Date(d);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
}

/* ── Core Mock & Progress ── */
export function saveActiveMock(state) { safeWrite(KEYS.ACTIVE_MOCK, state); }
export function loadActiveMock() { return safeRead(KEYS.ACTIVE_MOCK, null); }
export function clearActiveMock() { localStorage.removeItem(KEYS.ACTIVE_MOCK); }

export function getHistory() { return safeRead(KEYS.HISTORY, []); }
export function addHistoryEntry(entry) {
  const list = getHistory();
  list.unshift(entry);
  safeWrite(KEYS.HISTORY, list.slice(0, 100));
}

export function getUsedQuestionIds() { return new Set(safeRead(KEYS.USED_IDS, [])); }
export function markQuestionIdsUsed(ids) {
  const existing = getUsedQuestionIds();
  ids.forEach(id => existing.add(id));
  safeWrite(KEYS.USED_IDS, [...existing]);
}
export function resetUsedQuestionIds() { localStorage.removeItem(KEYS.USED_IDS); }

export function getPracticeStats() {
  return safeRead(KEYS.PRACTICE_STATS, { attempted: 0, correct: 0 });
}

/* ── Practice Tracking, Spaced Revision & Bookmarks ── */
export function recordPracticeAttempt(isCorrect, meta = null) {
  const s = getPracticeStats();
  s.attempted = (s.attempted || 0) + 1;
  if (isCorrect) s.correct = (s.correct || 0) + 1;
  safeWrite(KEYS.PRACTICE_STATS, s);

  const ts = meta?.timestamp ? new Date(meta.timestamp) : new Date();
  const dayKey = localDateKey(ts);

  const daily = getDailyLog();
  if (!daily[dayKey]) daily[dayKey] = { attempted: 0, correct: 0 };
  daily[dayKey].attempted += 1;
  if (isCorrect) daily[dayKey].correct += 1;
  safeWrite(KEYS.DAILY_LOG, daily);

  if (!meta) return;

  if (meta.subject && meta.topic) {
    const tStats = getTopicStats();
    const tKey = `${meta.subject}:::${meta.topic}`;
    if (!tStats[tKey]) {
      tStats[tKey] = { subject: meta.subject, topic: meta.topic, attempted: 0, correct: 0, lastTs: 0 };
    }
    tStats[tKey].attempted += 1;
    if (isCorrect) tStats[tKey].correct += 1;
    tStats[tKey].lastTs = ts.getTime();
    safeWrite(KEYS.TOPIC_STATS, tStats);
  }

  if (meta.subject && meta.topic && typeof meta.index === "number") {
    saveLastPosition({
      subject: meta.subject,
      topic: meta.topic,
      file: meta.file || "",
      index: meta.index,
      timestamp: ts.toISOString(),
    });
  }

  const qid = meta.questionId;
  if (qid) {
    const queue = getWrongQueue();
    if (!isCorrect) {
      const due = new Date(ts.getTime() + REVISION_DAYS[0] * 86400000);
      queue[qid] = {
        id: qid,
        subject: meta.subject || "",
        topic: meta.topic || "",
        file: meta.file || "",
        index: typeof meta.index === "number" ? meta.index : 0,
        stage: 0,
        dueAt: due.toISOString(),
      };
      safeWrite(KEYS.WRONG_QUEUE, queue);
    } else if (queue[qid]) {
      const nextStage = (queue[qid].stage || 0) + 1;
      if (nextStage >= REVISION_DAYS.length) delete queue[qid];
      else {
        queue[qid].stage = nextStage;
        queue[qid].dueAt = new Date(ts.getTime() + REVISION_DAYS[nextStage] * 86400000).toISOString();
      }
      safeWrite(KEYS.WRONG_QUEUE, queue);
    }
  }
}

export function getDailyLog() { return safeRead(KEYS.DAILY_LOG, {}); }
export function getTopicStats() { return safeRead(KEYS.TOPIC_STATS, {}); }
export function saveLastPosition(pos) { if (pos?.subject) safeWrite(KEYS.LAST_POS, pos); }
export function getLastPosition() { return safeRead(KEYS.LAST_POS, null); }
export function getWrongQueue() { return safeRead(KEYS.WRONG_QUEUE, {}); }

export function getDueRevisions(now = new Date()) {
  const nowMs = now.getTime();
  return Object.values(getWrongQueue()).filter(item => {
    const dueMs = item?.dueAt ? new Date(item.dueAt).getTime() : 0;
    return !Number.isNaN(dueMs) && dueMs <= nowMs;
  });
}

export function getBookmarks() { return safeRead(KEYS.BOOKMARKS, {}); }
export function isBookmarked(questionId) { return Boolean(questionId && getBookmarks()[questionId]); }
export function toggleBookmark(meta) {
  if (!meta?.questionId) return false;
  const bm = getBookmarks();
  if (bm[meta.questionId]) {
    delete bm[meta.questionId];
    safeWrite(KEYS.BOOKMARKS, bm);
    return false;
  }
  bm[meta.questionId] = {
    id: meta.questionId,
    subject: meta.subject || "",
    topic: meta.topic || "",
    file: meta.file || "",
    index: typeof meta.index === "number" ? meta.index : 0,
    savedAt: new Date().toISOString(),
  };
  safeWrite(KEYS.BOOKMARKS, bm);
  return true;
}

/* ── Mock Personal Bests & Swappable Leaderboard Adapter ── */
export function getMockBests() { return safeRead(KEYS.BESTS, {}); }

export function recordMockBest(paperKey, { score, maxMarks, accuracy, timeTakenSec, date }) {
  if (!paperKey) return { isFirstAttempt: false };
  const bests = getMockBests();
  const pct = maxMarks ? Math.round((Math.max(0, score) / maxMarks) * 100) : 0;
  const existing = bests[paperKey];
  const isFirstAttempt = !existing;

  if (!existing) {
    bests[paperKey] = {
      bestScore: score,
      maxMarks,
      bestPct: pct,
      attempts: 1,
      firstAttempt: { score, maxMarks, accuracy, timeTakenSec, date: date || new Date().toISOString() },
    };
  } else {
    existing.attempts = (existing.attempts || 1) + 1;
    if (score > existing.bestScore) {
      existing.bestScore = score;
      existing.maxMarks = maxMarks;
      existing.bestPct = pct;
    }
  }
  safeWrite(KEYS.BESTS, bests);
  return { isFirstAttempt, record: bests[paperKey] };
}

export function getLeaderboardPrefs() {
  return safeRead(KEYS.LB_PREFS, { nickname: "Ankush", optOut: false });
}
export function saveLeaderboardPrefs(prefs) { safeWrite(KEYS.LB_PREFS, prefs); }

/**
 * LEADERBOARD ADAPTER — Swap for Firebase / Supabase later.
 * Real ranking and first-attempt locking must be verified server-side.
 */
export function getLeaderboard(topicKey = "preset:full_150", range = "week") {
  const prefs = getLeaderboardPrefs();
  const bests = getMockBests();
  const maxMarks = topicKey === "preset:full_150" ? 150 : topicKey.startsWith("subject:") || topicKey.startsWith("preset:") ? 50 : 20;

  const sampleCache = safeRead(KEYS.LB_SAMPLE, {});
  const cacheKey = `${topicKey}|${range}`;
  if (!sampleCache[cacheKey]) {
    const names = ["Rohan_UK", "PriyaRawat", "DevBhoomi99", "KumaonAspirant", "GarhwalPCS", "NehaBisht", "ArjunNegi", "SaurabhJoshi"];
    const seed = [...cacheKey].reduce((a, c) => a + c.charCodeAt(0), 0);
    sampleCache[cacheKey] = names.map((nickname, idx) => {
      const ratio = Math.max(0.42, Math.min(0.94, 0.88 - idx * 0.055 + ((seed + idx * 7) % 5) * 0.01));
      return {
        nickname,
        score: Number((maxMarks * ratio).toFixed(2)),
        maxMarks,
        accuracy: Math.min(98, Math.round(ratio * 100 + 4)),
        timeTakenSec: Math.round(maxMarks * 34 + ((seed + idx * 19) % 240)),
        isMe: false,
      };
    });
    safeWrite(KEYS.LB_SAMPLE, sampleCache);
  }

  const rows = [...sampleCache[cacheKey]];
  const myFirst = bests[topicKey]?.firstAttempt;
  if (myFirst && !prefs.optOut) {
    rows.push({
      nickname: prefs.nickname || "You",
      score: myFirst.score,
      maxMarks: myFirst.maxMarks || maxMarks,
      accuracy: myFirst.accuracy || 0,
      timeTakenSec: myFirst.timeTakenSec || 0,
      isMe: true,
    });
  }

  rows.sort((a, b) => (b.score - a.score) || (b.accuracy - a.accuracy) || (a.timeTakenSec - b.timeTakenSec));
  const ranked = rows.map((r, i) => ({ ...r, rank: i + 1 }));
  const me = ranked.find(r => r.isMe) || null;
  const percentile = me ? Math.max(1, Math.round((me.rank / ranked.length) * 100)) : null;

  return { rows: ranked, me, percentile, optedOut: Boolean(prefs.optOut), totalParticipants: ranked.length };
}

export function clearAllProgress() {
  Object.values(KEYS).forEach(k => localStorage.removeItem(k));
}