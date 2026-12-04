import {
  AnalyticsSummary,
  Branch,
  QTypeStat,
  QuestionType,
  SubjectStat,
  TestAttempt,
} from "./types";

const STORAGE_KEY = "made_easy_gate_attempts_v1";
const DRAFT_PREFIX = "made_easy_gate_draft_v1:";

export interface ExamDraft {
  answers: Record<string, string>;
  visited: Record<string, boolean>;
  marked: Record<string, boolean>;
  timeSpent: Record<string, number>;
  currentIdx: number;
  secondsLeft: number;
  elapsedSec: number;
  updatedAt: string;
}

export function getClientAttempts(): TestAttempt[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function getClientAttemptById(id: string): TestAttempt | null {
  const attempts = getClientAttempts();
  return attempts.find((a) => a.id === id) || null;
}

export function saveClientAttempt(attempt: TestAttempt): TestAttempt[] {
  if (typeof window === "undefined") return [];
  const attempts = getClientAttempts();
  const idx = attempts.findIndex((a) => a.id === attempt.id);
  if (idx >= 0) {
    attempts[idx] = attempt;
  } else {
    attempts.unshift(attempt);
  }
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(attempts));
  return attempts;
}

export function deleteClientAttempt(id: string): TestAttempt[] {
  if (typeof window === "undefined") return [];
  const filtered = getClientAttempts().filter((a) => a.id !== id);
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(filtered));
  return filtered;
}

export function exportAttemptsJson(): string {
  const attempts = getClientAttempts();
  return JSON.stringify(
    {
      version: 1,
      exportedAt: new Date().toISOString(),
      attempts,
    },
    null,
    2
  );
}

export function importAttemptsJson(raw: string): { added: number; total: number } {
  if (typeof window === "undefined") return { added: 0, total: 0 };
  const parsed = JSON.parse(raw);
  const incomingList: unknown[] = Array.isArray(parsed)
    ? parsed
    : Array.isArray(parsed?.attempts)
      ? parsed.attempts
      : [];

  const existing = getClientAttempts();
  const seenIds = new Set(existing.map((a) => a.id));
  let added = 0;

  for (const item of incomingList) {
    if (
      item &&
      typeof item === "object" &&
      typeof (item as TestAttempt).id === "string" &&
      typeof (item as TestAttempt).testId === "string" &&
      Array.isArray((item as TestAttempt).questionResults)
    ) {
      const att = item as TestAttempt;
      if (!seenIds.has(att.id)) {
        seenIds.add(att.id);
        existing.push(att);
        added += 1;
      }
    }
  }

  existing.sort(
    (a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime()
  );
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(existing));
  return { added, total: existing.length };
}

export function saveDraft(testId: string, mode: string, draft: ExamDraft): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(`${DRAFT_PREFIX}${mode}:${testId}`, JSON.stringify(draft));
  } catch {
    // Ignore quota errors
  }
}

export function loadDraft(testId: string, mode: string): ExamDraft | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(`${DRAFT_PREFIX}${mode}:${testId}`);
    if (!raw) return null;
    return JSON.parse(raw) as ExamDraft;
  } catch {
    return null;
  }
}

export function clearDraft(testId: string, mode: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(`${DRAFT_PREFIX}${mode}:${testId}`);
  } catch {
    // Ignore
  }
}

export function getAttemptStatsByTest(
  attempts: TestAttempt[]
): Record<
  string,
  { count: number; bestPercentage: number; lastAttemptId: string; lastSubmittedAt: string }
> {
  const attemptStatsByTest: Record<
    string,
    { count: number; bestPercentage: number; lastAttemptId: string; lastSubmittedAt: string }
  > = {};

  for (const att of attempts) {
    const cur = attemptStatsByTest[att.testId];
    if (!cur) {
      attemptStatsByTest[att.testId] = {
        count: 1,
        bestPercentage: att.percentage,
        lastAttemptId: att.id,
        lastSubmittedAt: att.submittedAt,
      };
    } else {
      cur.count += 1;
      if (att.percentage > cur.bestPercentage) {
        cur.bestPercentage = att.percentage;
      }
    }
  }

  return attemptStatsByTest;
}

export function computeClientAnalytics(
  allAttempts: TestAttempt[],
  branchFilter?: string
): AnalyticsSummary {
  const attempts =
    branchFilter && (branchFilter === "DA" || branchFilter === "EC")
      ? allAttempts.filter((a) => a.branch === branchFilter)
      : allAttempts;

  const uniqueTests = new Set(attempts.map((a) => a.testId));

  let totalQuestionsSeen = 0;
  let totalQuestionsAttempted = 0;
  let totalCorrect = 0;
  let totalStudyTimeSec = 0;
  let sumPercentage = 0;
  let bestScorePercentage = 0;

  let correctTimeSum = 0;
  let correctTimeCount = 0;
  let incorrectTimeSum = 0;
  let incorrectTimeCount = 0;
  let unattemptedTimeSum = 0;
  let unattemptedTimeCount = 0;

  const qtypeMap: Record<
    QuestionType,
    {
      total: number;
      attempted: number;
      correct: number;
      incorrect: number;
      marksAwarded: number;
      marksLostToNegative: number;
    }
  > = {
    MCQ: { total: 0, attempted: 0, correct: 0, incorrect: 0, marksAwarded: 0, marksLostToNegative: 0 },
    MSQ: { total: 0, attempted: 0, correct: 0, incorrect: 0, marksAwarded: 0, marksLostToNegative: 0 },
    NAT: { total: 0, attempted: 0, correct: 0, incorrect: 0, marksAwarded: 0, marksLostToNegative: 0 },
  };

  const subjectMap: Record<
    string,
    {
      total: number;
      attempted: number;
      correct: number;
      incorrect: number;
      marksAwarded: number;
      maxMarks: number;
      timeSum: number;
    }
  > = {};

  const branchMap: Record<
    Branch,
    { attempts: number; pctSum: number; attempted: number; correct: number }
  > = {
    DA: { attempts: 0, pctSum: 0, attempted: 0, correct: 0 },
    EC: { attempts: 0, pctSum: 0, attempted: 0, correct: 0 },
  };

  for (const att of attempts) {
    totalQuestionsSeen += att.totalQuestions;
    totalQuestionsAttempted += att.attemptedCount;
    totalCorrect += att.correctCount;
    totalStudyTimeSec += att.timeTakenSec;
    sumPercentage += att.percentage;
    if (att.percentage > bestScorePercentage) {
      bestScorePercentage = att.percentage;
    }

    const b = branchMap[att.branch];
    if (b) {
      b.attempts += 1;
      b.pctSum += att.percentage;
      b.attempted += att.attemptedCount;
      b.correct += att.correctCount;
    }

    for (const qr of att.questionResults) {
      const qt = qtypeMap[qr.qtype];
      if (qt) {
        qt.total += 1;
        if (qr.isAttempted) {
          qt.attempted += 1;
          if (qr.isCorrect) qt.correct += 1;
          else {
            qt.incorrect += 1;
            if (qr.marksAwarded < 0) {
              qt.marksLostToNegative += Math.abs(qr.marksAwarded);
            }
          }
        }
        qt.marksAwarded += qr.marksAwarded;
      }

      const subj = qr.subject || "General";
      if (!subjectMap[subj]) {
        subjectMap[subj] = {
          total: 0,
          attempted: 0,
          correct: 0,
          incorrect: 0,
          marksAwarded: 0,
          maxMarks: 0,
          timeSum: 0,
        };
      }
      const sm = subjectMap[subj];
      sm.total += 1;
      sm.maxMarks += qr.marksRight;
      sm.marksAwarded += qr.marksAwarded;
      sm.timeSum += qr.timeSpentSec || 0;
      if (qr.isAttempted) {
        sm.attempted += 1;
        if (qr.isCorrect) sm.correct += 1;
        else sm.incorrect += 1;
      }

      if (qr.isAttempted) {
        if (qr.isCorrect) {
          correctTimeSum += qr.timeSpentSec || 0;
          correctTimeCount += 1;
        } else {
          incorrectTimeSum += qr.timeSpentSec || 0;
          incorrectTimeCount += 1;
        }
      } else {
        unattemptedTimeSum += qr.timeSpentSec || 0;
        unattemptedTimeCount += 1;
      }
    }
  }

  const scoreTrend = [...attempts]
    .slice(0, 25)
    .reverse()
    .map((a) => ({
      attemptId: a.id,
      date: a.submittedAt,
      testTitle: a.testTitle,
      branch: a.branch,
      percentage: Math.round(a.percentage * 10) / 10,
      accuracy: Math.round(a.accuracy * 10) / 10,
    }));

  const qtypeStats: QTypeStat[] = (["MCQ", "MSQ", "NAT"] as QuestionType[]).map((qt) => {
    const s = qtypeMap[qt];
    return {
      qtype: qt,
      total: s.total,
      attempted: s.attempted,
      correct: s.correct,
      incorrect: s.incorrect,
      accuracy: s.attempted > 0 ? Math.round((s.correct / s.attempted) * 1000) / 10 : 0,
      marksAwarded: Math.round(s.marksAwarded * 100) / 100,
      marksLostToNegative: Math.round(s.marksLostToNegative * 100) / 100,
    };
  });

  const subjectStats: SubjectStat[] = Object.entries(subjectMap)
    .map(([subject, s]) => ({
      subject,
      total: s.total,
      attempted: s.attempted,
      correct: s.correct,
      incorrect: s.incorrect,
      accuracy: s.attempted > 0 ? Math.round((s.correct / s.attempted) * 1000) / 10 : 0,
      marksAwarded: Math.round(s.marksAwarded * 100) / 100,
      maxMarks: Math.round(s.maxMarks * 100) / 100,
      avgTimeSec: s.total > 0 ? Math.round(s.timeSum / s.total) : 0,
    }))
    .sort((a, b) => b.total - a.total);

  const branchStats = (["DA", "EC"] as Branch[]).map((br) => {
    const b = branchMap[br];
    return {
      branch: br,
      attempts: b.attempts,
      avgPercentage: b.attempts > 0 ? Math.round((b.pctSum / b.attempts) * 10) / 10 : 0,
      accuracy: b.attempted > 0 ? Math.round((b.correct / b.attempted) * 1000) / 10 : 0,
    };
  });

  return {
    totalAttempts: attempts.length,
    uniqueTestsAttempted: uniqueTests.size,
    totalQuestionsSeen,
    totalQuestionsAttempted,
    totalCorrect,
    overallAccuracy:
      totalQuestionsAttempted > 0
        ? Math.round((totalCorrect / totalQuestionsAttempted) * 1000) / 10
        : 0,
    avgScorePercentage:
      attempts.length > 0 ? Math.round((sumPercentage / attempts.length) * 10) / 10 : 0,
    bestScorePercentage: Math.round(bestScorePercentage * 10) / 10,
    avgTimePerQuestionSec:
      totalQuestionsSeen > 0 ? Math.round(totalStudyTimeSec / totalQuestionsSeen) : 0,
    totalStudyTimeSec,
    scoreTrend,
    branchStats,
    qtypeStats,
    subjectStats,
    timeAnalysis: {
      avgCorrectTimeSec: correctTimeCount > 0 ? Math.round(correctTimeSum / correctTimeCount) : 0,
      avgIncorrectTimeSec:
        incorrectTimeCount > 0 ? Math.round(incorrectTimeSum / incorrectTimeCount) : 0,
      avgUnattemptedTimeSec:
        unattemptedTimeCount > 0 ? Math.round(unattemptedTimeSum / unattemptedTimeCount) : 0,
    },
    recentAttempts: attempts.slice(0, 30).map(({ questionResults: _qr, ...rest }) => rest),
  };
}
