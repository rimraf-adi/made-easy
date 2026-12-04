import fs from "fs";
import path from "path";
import {
  AnalyticsSummary,
  Branch,
  QTypeStat,
  QuestionType,
  SubjectStat,
  TestAttempt,
} from "./types";

const DATA_DIR = path.join(process.cwd(), ".data");
const ATTEMPTS_FILE = path.join(DATA_DIR, "attempts.json");

function ensureDataFile() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(ATTEMPTS_FILE)) {
    fs.writeFileSync(ATTEMPTS_FILE, "[]", "utf-8");
  }
}

export function getAllAttempts(): TestAttempt[] {
  ensureDataFile();
  try {
    const raw = fs.readFileSync(ATTEMPTS_FILE, "utf-8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function getAttemptById(id: string): TestAttempt | null {
  const attempts = getAllAttempts();
  return attempts.find((a) => a.id === id) || null;
}

export function saveAttempt(attempt: TestAttempt): TestAttempt {
  ensureDataFile();
  const attempts = getAllAttempts();
  const idx = attempts.findIndex((a) => a.id === attempt.id);
  if (idx >= 0) {
    attempts[idx] = attempt;
  } else {
    attempts.unshift(attempt);
  }
  fs.writeFileSync(ATTEMPTS_FILE, JSON.stringify(attempts, null, 2), "utf-8");
  return attempt;
}

export function deleteAttempt(id: string): boolean {
  ensureDataFile();
  const attempts = getAllAttempts();
  const filtered = attempts.filter((a) => a.id !== id);
  if (filtered.length === attempts.length) return false;
  fs.writeFileSync(ATTEMPTS_FILE, JSON.stringify(filtered, null, 2), "utf-8");
  return true;
}

export function computeAnalytics(branchFilter?: string): AnalyticsSummary {
  const all = getAllAttempts();
  const attempts =
    branchFilter && (branchFilter === "DA" || branchFilter === "EC")
      ? all.filter((a) => a.branch === branchFilter)
      : all;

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
