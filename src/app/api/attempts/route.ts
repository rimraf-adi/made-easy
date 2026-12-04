import { NextRequest, NextResponse } from "next/server";
import { getTestById } from "@/lib/tests";
import { evaluateAnswer } from "@/lib/evaluator";
import { QuestionResult, TestAttempt } from "@/lib/types";
import crypto from "crypto";

interface SubmitPayload {
  testId: string;
  mode: "exam" | "practice";
  startedAt: string;
  timeTakenSec: number;
  answers: Record<string, string>;
  timeSpent: Record<string, number>;
  marked: Record<string, boolean>;
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as SubmitPayload;
    const test = await getTestById(body.testId, true);
    if (!test) {
      return NextResponse.json({ error: "Test not found" }, { status: 404 });
    }

    const { summary, questions } = test;
    let totalMarks = 0;
    let maxMarks = 0;
    let attemptedCount = 0;
    let correctCount = 0;
    let incorrectCount = 0;
    let unattemptedCount = 0;

    const questionResults: QuestionResult[] = questions.map((q) => {
      const userAnswer = (body.answers?.[q.qnum] || "").trim();
      const isAttempted = userAnswer.length > 0;
      const correctAnswer = q.answer || "";
      const isCorrect = isAttempted
        ? evaluateAnswer(q.qtype, userAnswer, correctAnswer, q.solutionText || "")
        : false;

      maxMarks += q.marksRight;

      let marksAwarded = 0;
      if (!isAttempted) {
        unattemptedCount += 1;
      } else {
        attemptedCount += 1;
        if (isCorrect) {
          correctCount += 1;
          marksAwarded = q.marksRight;
        } else {
          incorrectCount += 1;
          marksAwarded = q.marksWrong > 0 ? -q.marksWrong : 0;
        }
      }

      totalMarks += marksAwarded;

      return {
        qnum: q.qnum,
        qtype: q.qtype,
        subject: q.subject,
        topic: q.topic,
        marksRight: q.marksRight,
        marksWrong: q.marksWrong,
        userAnswer,
        correctAnswer,
        isAttempted,
        isCorrect,
        marksAwarded: Math.round(marksAwarded * 100) / 100,
        timeSpentSec: Math.round(body.timeSpent?.[q.qnum] || 0),
        markedForReview: Boolean(body.marked?.[q.qnum]),
      };
    });

    totalMarks = Math.round(totalMarks * 100) / 100;
    maxMarks = Math.round(maxMarks * 100) / 100;
    const percentage = maxMarks > 0 ? Math.round((totalMarks / maxMarks) * 1000) / 10 : 0;
    const accuracy =
      attemptedCount > 0 ? Math.round((correctCount / attemptedCount) * 1000) / 10 : 0;

    const attempt: TestAttempt = {
      id: crypto.randomUUID(),
      testId: summary.id,
      testTitle: summary.title,
      branch: summary.branch,
      year: summary.year,
      category: summary.category,
      mode: body.mode || "exam",
      startedAt: body.startedAt || new Date().toISOString(),
      submittedAt: new Date().toISOString(),
      durationSec: summary.durationMinutes * 60,
      timeTakenSec: Math.max(1, Math.round(body.timeTakenSec || 0)),
      totalMarks,
      maxMarks,
      percentage,
      accuracy,
      totalQuestions: questions.length,
      attemptedCount,
      correctCount,
      incorrectCount,
      unattemptedCount,
      questionResults,
    };

    return NextResponse.json({ attempt }, { status: 201 });
  } catch (err) {
    console.error("Error grading attempt:", err);
    return NextResponse.json({ error: "Failed to grade test attempt" }, { status: 500 });
  }
}
