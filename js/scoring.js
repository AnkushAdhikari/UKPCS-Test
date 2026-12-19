// Official UKPSC Upper PCS Prelims Paper 1 (GS) scoring rules
export const UKPSC_RULES = {
  MARKS_CORRECT: 1,
  MARKS_WRONG: 0.25,
  MARKS_SKIPPED: 0,
};

export function isUttarakhandQuestion(q) {
  return (
    q.subject === "Uttarakhand Special" ||
    q.topic === "Uttarakhand Geography" ||
    q.topic === "Uttarakhand Economy"
  );
}

export function scoreMock(questions, answersMap) {
  let correct = 0;
  let wrong = 0;
  let skipped = 0;

  let ukTotal = 0, ukCorrect = 0, ukWrong = 0;
  let gsTotal = 0, gsCorrect = 0, gsWrong = 0;

  const bySubject = {};

  for (const q of questions) {
    const userAns = answersMap[q.id] || "";
    const isUK = isUttarakhandQuestion(q);

    if (!bySubject[q.subject]) {
      bySubject[q.subject] = { total: 0, correct: 0, wrong: 0, skipped: 0, score: 0 };
    }
    const bucket = bySubject[q.subject];
    bucket.total += 1;
    if (isUK) ukTotal += 1; else gsTotal += 1;

    if (!userAns) {
      skipped += 1;
      bucket.skipped += 1;
    } else if (userAns === q.answer) {
      correct += 1;
      bucket.correct += 1;
      bucket.score += UKPSC_RULES.MARKS_CORRECT;
      if (isUK) ukCorrect += 1; else gsCorrect += 1;
    } else {
      wrong += 1;
      bucket.wrong += 1;
      bucket.score -= UKPSC_RULES.MARKS_WRONG;
      if (isUK) ukWrong += 1; else gsWrong += 1;
    }
  }

  const maxMarks = questions.length * UKPSC_RULES.MARKS_CORRECT;
  const netScore = Number((correct * UKPSC_RULES.MARKS_CORRECT - wrong * UKPSC_RULES.MARKS_WRONG).toFixed(2));
  const attempted = correct + wrong;
  const accuracy = attempted ? Number(((correct / attempted) * 100).toFixed(1)) : 0;

  return {
    totalQuestions: questions.length,
    maxMarks,
    correct,
    wrong,
    skipped,
    attempted,
    netScore,
    accuracy,
    uk: {
      total: ukTotal,
      correct: ukCorrect,
      wrong: ukWrong,
      score: Number((ukCorrect - ukWrong * UKPSC_RULES.MARKS_WRONG).toFixed(2)),
    },
    general: {
      total: gsTotal,
      correct: gsCorrect,
      wrong: gsWrong,
      score: Number((gsCorrect - gsWrong * UKPSC_RULES.MARKS_WRONG).toFixed(2)),
    },
    bySubject,
  };
}
