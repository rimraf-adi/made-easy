"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import LatexRenderer from "@/components/LatexRenderer";
import { getClientAttemptById } from "@/lib/clientStorage";
import { ClientQuestion, QuestionResult, TestAttempt } from "@/lib/types";
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  Clock,
  MinusCircle,
  RotateCcw,
  Target,
  XCircle,
} from "lucide-react";

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}m ${s}s`;
}

export default function ResultPage() {
  const params = useParams<{ id: string }>();
  const attemptId = params?.id;

  const [attempt, setAttempt] = useState<TestAttempt | null>(null);
  const [questions, setQuestions] = useState<ClientQuestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"ALL" | "CORRECT" | "INCORRECT" | "UNATTEMPTED" | "MARKED">(
    "ALL"
  );

  useEffect(() => {
    if (!attemptId) return;
    const localAttempt = getClientAttemptById(attemptId);
    if (!localAttempt) {
      setLoading(false);
      return;
    }
    setAttempt(localAttempt);
    fetch(`/api/tests/${localAttempt.testId}?solutions=1`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) {
          setQuestions(data.questions || []);
        }
      })
      .finally(() => setLoading(false));
  }, [attemptId]);

  const questionMap = useMemo(() => {
    const map = new Map<string, ClientQuestion>();
    for (const q of questions) map.set(q.qnum, q);
    return map;
  }, [questions]);

  const subjectBreakdown = useMemo(() => {
    if (!attempt) return [];
    const map = new Map<
      string,
      { subject: string; total: number; correct: number; incorrect: number; marks: number; max: number }
    >();
    for (const qr of attempt.questionResults) {
      const cur = map.get(qr.subject) || {
        subject: qr.subject,
        total: 0,
        correct: 0,
        incorrect: 0,
        marks: 0,
        max: 0,
      };
      cur.total += 1;
      cur.max += qr.marksRight;
      cur.marks += qr.marksAwarded;
      if (qr.isAttempted) {
        if (qr.isCorrect) cur.correct += 1;
        else cur.incorrect += 1;
      }
      map.set(qr.subject, cur);
    }
    return Array.from(map.values());
  }, [attempt]);

  const filteredResults = useMemo(() => {
    if (!attempt) return [];
    return attempt.questionResults.filter((qr) => {
      if (filter === "CORRECT") return qr.isAttempted && qr.isCorrect;
      if (filter === "INCORRECT") return qr.isAttempted && !qr.isCorrect;
      if (filter === "UNATTEMPTED") return !qr.isAttempted;
      if (filter === "MARKED") return qr.markedForReview;
      return true;
    });
  }, [attempt, filter]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#f5f7fa]">
        <Navbar />
        <div className="mx-auto max-w-6xl p-8 text-center text-sm text-slate-500">
          Loading test scorecard...
        </div>
      </div>
    );
  }

  if (!attempt) {
    return (
      <div className="min-h-screen bg-[#f5f7fa]">
        <Navbar />
        <div className="mx-auto max-w-6xl p-8 text-center space-y-3">
          <p className="text-base font-semibold text-slate-700">Attempt not found</p>
          <Link href="/" className="inline-block rounded-lg bg-[#2b78e4] px-4 py-2 text-xs text-white">
            Back to Test Series
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f5f7fa]">
      <Navbar />

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 space-y-6">
        {/* Top Breadcrumb & Retake */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link
              href="/"
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back to Catalog
            </Link>
            <h1 className="mt-1 text-lg sm:text-xl font-bold text-slate-900">
              {attempt.testTitle}
            </h1>
            <p className="text-xs text-slate-500">
              {attempt.branch} • {attempt.year === "gate_2026" ? "GATE 2026" : "GATE 2025"} •{" "}
              <span className="uppercase font-semibold">{attempt.mode}</span> • Submitted{" "}
              {new Date(attempt.submittedAt).toLocaleString()}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href={`/test/${attempt.testId}?mode=exam`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Retake Exam
            </Link>
            <Link
              href="/analytics"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#2b78e4] px-3 py-2 text-xs font-semibold text-white hover:bg-[#1d5fc2]"
            >
              View Overall Analytics
            </Link>
          </div>
        </div>

        {/* Scorecard KPIs */}
        <section className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Score</span>
              <Award className="h-4 w-4 text-[#2b78e4]" />
            </div>
            <div className="mt-1 text-2xl font-bold text-slate-900">
              {attempt.totalMarks}{" "}
              <span className="text-sm font-normal text-slate-400">/ {attempt.maxMarks}</span>
            </div>
            <div className="text-xs font-semibold text-[#2b78e4]">{attempt.percentage}%</div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Accuracy</span>
              <Target className="h-4 w-4 text-purple-600" />
            </div>
            <div className="mt-1 text-2xl font-bold text-slate-900">{attempt.accuracy}%</div>
            <div className="text-xs text-slate-500">
              {attempt.attemptedCount} / {attempt.totalQuestions} attempted
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Correct</span>
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            </div>
            <div className="mt-1 text-2xl font-bold text-emerald-700">{attempt.correctCount}</div>
            <div className="text-xs text-slate-500">Questions right</div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Incorrect</span>
              <XCircle className="h-4 w-4 text-red-500" />
            </div>
            <div className="mt-1 text-2xl font-bold text-red-600">{attempt.incorrectCount}</div>
            <div className="text-xs text-slate-500">{attempt.unattemptedCount} skipped</div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Time Taken</span>
              <Clock className="h-4 w-4 text-amber-500" />
            </div>
            <div className="mt-1 text-2xl font-bold text-slate-900">
              {formatDuration(attempt.timeTakenSec)}
            </div>
            <div className="text-xs text-slate-500">
              Avg {Math.round(attempt.timeTakenSec / Math.max(1, attempt.totalQuestions))}s / Q
            </div>
          </div>
        </section>

        {/* Subject Breakdown */}
        <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <h2 className="text-sm font-bold text-slate-900 mb-3">Section / Subject Breakdown</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {subjectBreakdown.map((sb) => {
              const pct = sb.max > 0 ? Math.max(0, Math.round((sb.marks / sb.max) * 100)) : 0;
              return (
                <div key={sb.subject} className="rounded-lg border border-slate-100 bg-slate-50 p-3">
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-800">
                    <span>{sb.subject}</span>
                    <span>
                      {Math.round(sb.marks * 100) / 100} / {Math.round(sb.max * 100) / 100} marks
                    </span>
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                    <div
                      className="h-full rounded-full bg-[#2b78e4]"
                      style={{ width: `${Math.min(100, pct)}%` }}
                    />
                  </div>
                  <div className="mt-1.5 flex items-center gap-3 text-[11px] text-slate-500">
                    <span className="text-emerald-700 font-medium">{sb.correct} Correct</span>
                    <span className="text-red-600 font-medium">{sb.incorrect} Incorrect</span>
                    <span>{sb.total - sb.correct - sb.incorrect} Skipped</span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Question-by-Question Review */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-slate-900">
              Detailed Question &amp; Solution Review
            </h2>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { key: "ALL", label: `All (${attempt.totalQuestions})` },
                  { key: "CORRECT", label: `Correct (${attempt.correctCount})` },
                  { key: "INCORRECT", label: `Incorrect (${attempt.incorrectCount})` },
                  { key: "UNATTEMPTED", label: `Skipped (${attempt.unattemptedCount})` },
                  { key: "MARKED", label: "Marked" },
                ] as const
              ).map((f) => (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => setFilter(f.key)}
                  className={`rounded-full px-3 py-1 text-xs font-medium border transition-colors ${
                    filter === f.key
                      ? "border-[#2b78e4] bg-blue-50 text-[#2b78e4]"
                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-4">
            {filteredResults.map((qr: QuestionResult) => {
              const q = questionMap.get(qr.qnum);
              if (!q) return null;

              const statusBadge = !qr.isAttempted ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600">
                  <MinusCircle className="h-3.5 w-3.5" /> Unattempted (0)
                </span>
              ) : qr.isCorrect ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Correct (+{qr.marksAwarded})
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-red-700">
                  <XCircle className="h-3.5 w-3.5" /> Incorrect ({qr.marksAwarded})
                </span>
              );

              return (
                <div
                  key={qr.qnum}
                  className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-slate-900">Q.{qr.qnum}</span>
                      <span className="rounded bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-[#1d5fc2]">
                        {qr.qtype}
                      </span>
                      <span className="text-xs text-slate-500">{qr.subject}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-xs text-slate-500">Time: {qr.timeSpentSec}s</span>
                      {statusBadge}
                    </div>
                  </div>

                  <LatexRenderer
                    content={q.questionLatex}
                    testId={attempt.testId}
                    className="text-sm text-slate-900"
                  />

                  {q.options.length > 0 && (
                    <div className="grid gap-2 sm:grid-cols-2">
                      {q.options.map((opt) => {
                        const isCorrectOpt = qr.correctAnswer
                          .split(",")
                          .map((s) => s.trim().toUpperCase())
                          .includes(opt.option.toUpperCase());
                        const isUserOpt = qr.userAnswer
                          .split(",")
                          .map((s) => s.trim().toUpperCase())
                          .includes(opt.option.toUpperCase());

                        let borderCls = "border-slate-200 bg-white";
                        if (isCorrectOpt) borderCls = "border-emerald-400 bg-emerald-50/70";
                        else if (isUserOpt && !isCorrectOpt) borderCls = "border-red-400 bg-red-50/70";

                        return (
                          <div
                            key={opt.option}
                            className={`flex items-start gap-2 rounded-lg border p-2.5 text-xs ${borderCls}`}
                          >
                            <span className="font-bold text-slate-700">({opt.option})</span>
                            <div className="flex-1">
                              <LatexRenderer
                                content={opt.latex || opt.text}
                                testId={attempt.testId}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-4 rounded-lg bg-slate-50 px-3 py-2 text-xs">
                    <div>
                      Your Answer:{" "}
                      <strong className={qr.isCorrect ? "text-emerald-700" : "text-red-600"}>
                        {qr.userAnswer || "—"}
                      </strong>
                    </div>
                    <div>
                      Correct Answer:{" "}
                      <strong className="text-emerald-700">{qr.correctAnswer}</strong>
                    </div>
                  </div>

                  {(q.solutionLatex || q.solutionText) && (
                    <div className="rounded-lg border border-blue-100 bg-blue-50/40 p-4 space-y-1.5">
                      <div className="text-xs font-bold uppercase tracking-wide text-[#1d5fc2]">
                        Solution
                      </div>
                      <LatexRenderer
                        content={q.solutionLatex || q.solutionText || ""}
                        testId={attempt.testId}
                        className="text-sm text-slate-800"
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
}
