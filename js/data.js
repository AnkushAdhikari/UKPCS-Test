// Central data loader & stratified UKPSC mock builder
import { getUsedQuestionIds } from "./storage.js";

const BASE = "./data";

export async function loadManifest() {
  const res = await fetch(`${BASE}/manifest.json`);
  if (!res.ok) throw new Error("Could not load data/manifest.json. Make sure data/ is inside UKPCS-Test/ and run via Live Server.");
  return res.json();
}

export async function loadJsonFile(relPath, includeReview = false) {
  const res = await fetch(`${BASE}/${relPath}`);
  if (!res.ok) throw new Error(`Could not load ${BASE}/${relPath}`);
  const list = await res.json();
  return includeReview ? list : list.filter(q => !q.needsReview && q.answer);
}

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Official UKPSC Upper PCS Prelims GS Paper 1 Blueprint (150 Qs, >= 50 Uttarakhand)
export const MOCK_PRESETS = {
  full_150: {
    id: "full_150",
    title: "UKPSC Upper PCS Prelims – Full GS Mock (150 Qs)",
    durationMinutes: 120,
    quotas: [
      ["by_subject/uttarakhand-special.json", 26],
      ["by_topic/geography/uttarakhand-geography.json", 16],
      ["by_topic/economy/uttarakhand-economy.json", 8],
      ["by_subject/history.json", 20],
      ["by_subject/polity.json", 20],
      ["by_topic/geography/indian-geography.json", 10],
      ["by_topic/geography/physical-geography.json", 3],
      ["by_topic/geography/world-geography.json", 3],
      ["by_subject/science-and-technology.json", 16],
      ["by_topic/economy/indian-economy.json", 4],
      ["by_topic/economy/banking-and-finance.json", 2],
      ["by_topic/economy/budget-and-taxation.json", 2],
      ["by_topic/economy/planning-and-schemes.json", 2],
      ["by_subject/environment-and-ecology.json", 8],
      ["by_subject/current-affairs.json", 6],
      ["by_subject/general-studies-misc.json", 4],
    ],
  },
  mini_50: {
    id: "mini_50",
    title: "UKPSC Mini GS Mock (50 Qs)",
    durationMinutes: 40,
    quotas: [
      ["by_subject/uttarakhand-special.json", 9],
      ["by_topic/geography/uttarakhand-geography.json", 5],
      ["by_topic/economy/uttarakhand-economy.json", 3],
      ["by_subject/history.json", 7],
      ["by_subject/polity.json", 7],
      ["by_topic/geography/indian-geography.json", 4],
      ["by_subject/science-and-technology.json", 6],
      ["by_topic/economy/indian-economy.json", 3],
      ["by_subject/environment-and-ecology.json", 3],
      ["by_subject/current-affairs.json", 3],
    ],
  },
  uk_50: {
    id: "uk_50",
    title: "Uttarakhand Special Full Drill (50 Qs)",
    durationMinutes: 40,
    quotas: [
      ["by_subject/uttarakhand-special.json", 26],
      ["by_topic/geography/uttarakhand-geography.json", 16],
      ["by_topic/economy/uttarakhand-economy.json", 8],
    ],
  },
};

export async function buildMockPaper(presetKey = "full_150") {
  const preset = MOCK_PRESETS[presetKey] || MOCK_PRESETS.full_150;
  const usedIds = getUsedQuestionIds();
  const pickedIds = new Set();
  const questions = [];

  const loadedPools = await Promise.all(
    preset.quotas.map(async ([relPath, count]) => ({
      relPath,
      count,
      pool: shuffle(await loadJsonFile(relPath, false)),
    }))
  );

  for (const { count, pool } of loadedPools) {
    // Prefer unseen questions first; fall back to seen ones if pool exhausted
    const fresh = pool.filter(q => !usedIds.has(q.id) && !pickedIds.has(q.id));
    const fallback = pool.filter(q => usedIds.has(q.id) && !pickedIds.has(q.id));
    const chosen = [...fresh, ...fallback].slice(0, count);
    for (const q of chosen) {
      pickedIds.add(q.id);
      questions.push(q);
    }
  }

  return {
    mockId: `${preset.id}-${Date.now()}`,
    presetKey: preset.id,
    title: preset.title,
    durationMinutes: preset.durationMinutes,
    questions: shuffle(questions),
  };
}
