"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import {
  computeClientAnalytics,
  deleteClientAttempt,
  exportAttemptsJson,
  getClientAttempts,
  importAttemptsJson,
} from "@/lib/clientStorage";
import { AnalyticsSummary } from "@/lib/types";
import {
  Award,
  BarChart3,
  Clock,
  Download,
  Flame,
  Target,
  Trash2,
  TrendingUp,
  Upload,
} from "lucide-react";

function formatStudyTime(sec: number): string {
  const hrs = Math.floor(sec / 3600);
  const mins = Math.floor((sec % 3600) / 60);
  if (hrs > 0) return `${hrs}h ${mins}m`;
  return `${mins}m ${sec % 60}s`;
}

export default function AnalyticsPage() {
  const [branch, setBranch] = useState<"ALL" | "DA" | "EC">("ALL");
  const [data, setData] = useState<AnalyticsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [importMsg, setImportMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadAnalytics = (b: "ALL" | "DA" | "EC") => {
    setLoading(true);
    const attempts = getClientAttempts();
    setData(computeClientAnalytics(attempts, b === "ALL" ? undefined : b));
    setLoading(false);
  };

  useEffect(() => {
    loadAnalytics(branch);
  }, [branch]);

  const handleDeleteAttempt = (id: string) => {
    if (!confirm("Delete this test attempt from your analytics?")) return;
    deleteClientAttempt(id);
    loadAnalytics(branch);
  };

  const handleExport = () => {
    const json = exportAttemptsJson();
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `made-easy-gate-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const { added, total } = importAttemptsJson(text);
      setImportMsg(`Imported ${added} new attempt(s). Total saved: ${total}.`);
      loadAnalytics(branch);
    } catch {
      setImportMsg("Invalid backup JSON file.");
    } finally {
      e.target.value = "";
    }
  };

  return (
    <div className="min-h-screen bg-[#f5f7fa]">
      <Navbar />

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-slate-900">Performance Analytics Hub</h1>
            <p className="text-xs text-slate-500">
              Track accuracy, negative marking impact, time management, and subject mastery.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" />
              Export JSON
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Upload className="h-3.5 w-3.5" />
              Import JSON
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleImport}
              className="hidden"
            />

            <div className="flex items-center rounded-lg border border-slate-200 bg-white p-0.5 text-xs font-medium">
              {(["ALL", "DA", "EC"] as const).map((b) => (
                <button
                  key={b}
                  type="button"
                  onClick={() => setBranch(b)}
                  className={`rounded-md px-3 py-1.5 transition-colors ${
                    branch === b
                      ? "bg-[#2b78e4] text-white"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {b === "ALL" ? "All Branches" : b}
                </button>
              ))}
            </div>
          </div>
        </div>

        {importMsg && (
          <div className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-2 text-xs font-medium text-[#1d5fc2] flex items-center justify-between">
            <span>{importMsg}</span>
            <button
              type="button"
              onClick={() => setImportMsg(null)}
              className="text-[11px] underline"
            >
              Dismiss
            </button>
          </div>
        )}

        {loading ? (
          <div className="rounded-xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
            Computing analytics...
          </div>
        ) : !data || data.totalAttempts === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-12 text-center space-y-3">
            <BarChart3 className="mx-auto h-10 w-10 text-slate-300" />
            <h2 className="text-base font-semibold text-slate-800">No Test Attempts Yet</h2>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Complete at least one Exam or Practice test to unlock score trends, subject mastery
              breakdowns, and time-per-question insights.
            </p>
            <Link
              href="/"
              className="inline-block rounded-lg bg-[#2b78e4] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1d5fc2]"
            >
              Browse Test Series
            </Link>
          </div>
        ) : (
          <>
            {/* KPI Strip */}
            <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>Attempts</span>
                  <Flame className="h-4 w-4 text-orange-500" />
                </div>
                <div className="mt-1 text-2xl font-bold text-slate-900">{data.totalAttempts}</div>
                <div className="text-[11px] text-slate-500">
                  {data.uniqueTestsAttempted} unique papers
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>Avg Score</span>
                  <Award className="h-4 w-4 text-[#2b78e4]" />
                </div>
                <div className="mt-1 text-2xl font-bold text-slate-900">
                  {data.avgScorePercentage}%
                </div>
                <div className="text-[11px] text-slate-500">Best: {data.bestScorePercentage}%</div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>Accuracy</span>
                  <Target className="h-4 w-4 text-emerald-600" />
                </div>
                <div className="mt-1 text-2xl font-bold text-emerald-700">
                  {data.overallAccuracy}%
                </div>
                <div className="text-[11px] text-slate-500">
                  {data.totalCorrect} / {data.totalQuestionsAttempted} right
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>Solved</span>
                  <TrendingUp className="h-4 w-4 text-indigo-600" />
                </div>
                <div className="mt-1 text-2xl font-bold text-slate-900">
                  {data.totalQuestionsAttempted}
                </div>
                <div className="text-[11px] text-slate-500">
                  of {data.totalQuestionsSeen} seen
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>Avg Time / Q</span>
                  <Clock className="h-4 w-4 text-amber-500" />
                </div>
                <div className="mt-1 text-2xl font-bold text-slate-900">
                  {data.avgTimePerQuestionSec}s
                </div>
                <div className="text-[11px] text-slate-500">Per question</div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>Study Time</span>
                  <Clock className="h-4 w-4 text-purple-600" />
                </div>
                <div className="mt-1 text-2xl font-bold text-slate-900">
                  {formatStudyTime(data.totalStudyTimeSec)}
                </div>
                <div className="text-[11px] text-slate-500">Total active time</div>
              </div>
            </section>

            {/* Score Trend SVG Chart + Time Analysis */}
            <section className="grid gap-4 lg:grid-cols-3">
              <div className="lg:col-span-2 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-sm font-bold text-slate-900">
                    Score &amp; Accuracy Trend (Last {data.scoreTrend.length} Attempts)
                  </h2>
                  <div className="flex items-center gap-3 text-[11px]">
                    <span className="inline-flex items-center gap-1 text-[#2b78e4] font-semibold">
                      <span className="h-2 w-2 rounded-full bg-[#2b78e4]" /> Score %
                    </span>
                    <span className="inline-flex items-center gap-1 text-emerald-600 font-semibold">
                      <span className="h-2 w-2 rounded-full bg-emerald-600" /> Accuracy %
                    </span>
                  </div>
                </div>

                {data.scoreTrend.length === 1 ? (
                  <div className="h-44 flex items-center justify-center text-xs text-slate-500">
                    Attempt 2+ tests to visualize your trend line. Latest: Score{" "}
                    {data.scoreTrend[0].percentage}%, Accuracy {data.scoreTrend[0].accuracy}%
                  </div>
                ) : (
                  <div className="w-full overflow-x-auto">
                    <svg viewBox="0 0 600 180" className="w-full h-44">
                      {[0, 25, 50, 75, 100].map((val) => {
                        const y = 155 - (val / 100) * 135;
                        return (
                          <g key={val}>
                            <line
                              x1="36"
                              y1={y}
                              x2="585"
                              y2={y}
                              stroke="#e2e8f0"
                              strokeDasharray="3 3"
                            />
                            <text x="4" y={y + 4} fontSize="10" fill="#64748b">
                              {val}%
                            </text>
                          </g>
                        );
                      })}

                      {/* Score line */}
                      <polyline
                        fill="none"
                        stroke="#2b78e4"
                        strokeWidth="2.5"
                        points={data.scoreTrend
                          .map((pt, i) => {
                            const x =
                              45 +
                              (i / Math.max(1, data.scoreTrend.length - 1)) * (575 - 45);
                            const y = 155 - (Math.max(0, Math.min(100, pt.percentage)) / 100) * 135;
                            return `${x},${y}`;
                          })
                          .join(" ")}
                      />

                      {/* Accuracy line */}
                      <polyline
                        fill="none"
                        stroke="#10b981"
                        strokeWidth="2"
                        strokeDasharray="4 2"
                        points={data.scoreTrend
                          .map((pt, i) => {
                            const x =
                              45 +
                              (i / Math.max(1, data.scoreTrend.length - 1)) * (575 - 45);
                            const y = 155 - (Math.max(0, Math.min(100, pt.accuracy)) / 100) * 135;
                            return `${x},${y}`;
                          })
                          .join(" ")}
                      />

                      {data.scoreTrend.map((pt, i) => {
                        const x =
                          45 + (i / Math.max(1, data.scoreTrend.length - 1)) * (575 - 45);
                        const yScore =
                          155 - (Math.max(0, Math.min(100, pt.percentage)) / 100) * 135;
                        return (
                          <circle key={pt.attemptId} cx={x} cy={yScore} r="3.5" fill="#2b78e4">
                            <title>{`${pt.testTitle}: ${pt.percentage}% (Acc: ${pt.accuracy}%)`}</title>
                          </circle>
                        );
                      })}
                    </svg>
                  </div>
                )}
              </div>

              {/* Time & Negative Marking Card */}
              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
                <h2 className="text-sm font-bold text-slate-900">Time Management Breakdown</h2>
                <div className="space-y-3">
                  <div className="rounded-lg bg-emerald-50 p-3 flex items-center justify-between">
                    <span className="text-xs font-medium text-emerald-800">
                      Avg Time on Correct Qs
                    </span>
                    <span className="text-sm font-bold text-emerald-700">
                      {data.timeAnalysis.avgCorrectTimeSec}s
                    </span>
                  </div>
                  <div className="rounded-lg bg-red-50 p-3 flex items-center justify-between">
                    <span className="text-xs font-medium text-red-800">
                      Avg Time on Incorrect Qs
                    </span>
                    <span className="text-sm font-bold text-red-700">
                      {data.timeAnalysis.avgIncorrectTimeSec}s
                    </span>
                  </div>
                  <div className="rounded-lg bg-slate-100 p-3 flex items-center justify-between">
                    <span className="text-xs font-medium text-slate-700">
                      Avg Time on Skipped Qs
                    </span>
                    <span className="text-sm font-bold text-slate-800">
                      {data.timeAnalysis.avgUnattemptedTimeSec}s
                    </span>
                  </div>
                </div>
              </div>
            </section>

            {/* Question Type Performance */}
            <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <h2 className="text-sm font-bold text-slate-900 mb-3">
                Question Type Performance (MCQ / MSQ / NAT)
              </h2>
              <div className="grid gap-3 sm:grid-cols-3">
                {data.qtypeStats.map((qt) => (
                  <div key={qt.qtype} className="rounded-lg border border-slate-200 p-4 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="rounded bg-blue-50 px-2 py-0.5 text-xs font-bold text-[#1d5fc2]">
                        {qt.qtype}
                      </span>
                      <span className="text-sm font-bold text-slate-900">{qt.accuracy}% Acc</span>
                    </div>
                    <div className="text-xs text-slate-600 flex justify-between">
                      <span>
                        {qt.correct} right / {qt.incorrect} wrong
                      </span>
                      <span className="font-semibold text-slate-800">
                        {qt.marksAwarded} marks
                      </span>
                    </div>
                    <div className="text-[11px] text-red-600">
                      Lost to negative marking: <strong>-{qt.marksLostToNegative}</strong>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Subject Mastery */}
            <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <h2 className="text-sm font-bold text-slate-900 mb-3">Subject &amp; Topic Mastery</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2 pr-4 font-semibold">Subject / Topic</th>
                      <th className="py-2 px-3 font-semibold">Attempted</th>
                      <th className="py-2 px-3 font-semibold">Correct</th>
                      <th className="py-2 px-3 font-semibold">Accuracy</th>
                      <th className="py-2 px-3 font-semibold">Marks</th>
                      <th className="py-2 pl-3 font-semibold">Avg Time</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.subjectStats.map((s) => (
                      <tr key={s.subject}>
                        <td className="py-2.5 pr-4 font-semibold text-slate-900">{s.subject}</td>
                        <td className="py-2.5 px-3 text-slate-600">
                          {s.attempted} / {s.total}
                        </td>
                        <td className="py-2.5 px-3 text-emerald-700 font-medium">{s.correct}</td>
                        <td className="py-2.5 px-3">
                          <div className="flex items-center gap-2">
                            <div className="h-1.5 w-20 rounded-full bg-slate-200 overflow-hidden">
                              <div
                                className={`h-full rounded-full ${
                                  s.accuracy >= 70
                                    ? "bg-emerald-500"
                                    : s.accuracy >= 40
                                      ? "bg-amber-500"
                                      : "bg-red-500"
                                }`}
                                style={{ width: `${s.accuracy}%` }}
                              />
                            </div>
                            <span className="font-semibold text-slate-700">{s.accuracy}%</span>
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-slate-700">
                          {s.marksAwarded} / {s.maxMarks}
                        </td>
                        <td className="py-2.5 pl-3 text-slate-500">{s.avgTimeSec}s</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Recent Attempts */}
            <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <h2 className="text-sm font-bold text-slate-900 mb-3">Attempt History</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2 pr-4 font-semibold">Test Title</th>
                      <th className="py-2 px-3 font-semibold">Mode</th>
                      <th className="py-2 px-3 font-semibold">Score</th>
                      <th className="py-2 px-3 font-semibold">Accuracy</th>
                      <th className="py-2 px-3 font-semibold">Time</th>
                      <th className="py-2 px-3 font-semibold">Date</th>
                      <th className="py-2 pl-3 text-right font-semibold">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.recentAttempts.map((att) => (
                      <tr key={att.id}>
                        <td className="py-2.5 pr-4 font-semibold text-slate-900">
                          {att.testTitle}
                        </td>
                        <td className="py-2.5 px-3 uppercase text-[11px] font-semibold text-slate-600">
                          {att.mode}
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-[#2b78e4]">
                          {att.totalMarks}/{att.maxMarks} ({att.percentage}%)
                        </td>
                        <td className="py-2.5 px-3 text-emerald-700 font-medium">
                          {att.accuracy}%
                        </td>
                        <td className="py-2.5 px-3 text-slate-600">
                          {formatStudyTime(att.timeTakenSec)}
                        </td>
                        <td className="py-2.5 px-3 text-slate-500">
                          {new Date(att.submittedAt).toLocaleDateString()}
                        </td>
                        <td className="py-2.5 pl-3 text-right space-x-2">
                          <Link
                            href={`/results/${att.id}`}
                            className="font-semibold text-[#2b78e4] hover:underline"
                          >
                            Review
                          </Link>
                          <button
                            type="button"
                            onClick={() => handleDeleteAttempt(att.id)}
                            className="text-slate-400 hover:text-red-600"
                            title="Delete attempt"
                          >
                            <Trash2 className="inline h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  );
}
