"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import {
  computeClientAnalytics,
  getAttemptStatsByTest,
  getClientAttempts,
} from "@/lib/clientStorage";
import { AnalyticsSummary, Branch, TestCategory, TestSummary, Year } from "@/lib/types";
import {
  Award,
  BarChart3,
  BookOpen,
  CheckCircle2,
  Clock,
  FileText,
  Play,
  Search,
  Sparkles,
  Target,
} from "lucide-react";

interface AttemptStat {
  count: number;
  bestPercentage: number;
  lastAttemptId: string;
  lastSubmittedAt: string;
}

const CATEGORIES: ("All" | TestCategory)[] = [
  "All",
  "Advance",
  "Basic",
  "Mock",
  "Subjectwise",
  "Topicwise",
  "Demo",
];

export default function CatalogPage() {
  const [tests, setTests] = useState<TestSummary[]>([]);
  const [attemptStats, setAttemptStats] = useState<Record<string, AttemptStat>>({});
  const [analytics, setAnalytics] = useState<AnalyticsSummary | null>(null);
  const [loading, setLoading] = useState(true);

  const [branch, setBranch] = useState<"ALL" | Branch>("ALL");
  const [year, setYear] = useState<"ALL" | Year>("ALL");
  const [category, setCategory] = useState<"All" | TestCategory>("All");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ATTEMPTED" | "UNATTEMPTED">("ALL");
  const [search, setSearch] = useState("");

  useEffect(() => {
    const localAttempts = getClientAttempts();
    setAttemptStats(getAttemptStatsByTest(localAttempts));
    setAnalytics(computeClientAnalytics(localAttempts));

    fetch("/api/tests")
      .then((r) => r.json())
      .then((testsData) => {
        setTests(testsData.tests || []);
      })
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tests.filter((t) => {
      if (branch !== "ALL" && t.branch !== branch) return false;
      if (year !== "ALL" && t.year !== year) return false;
      if (category !== "All" && t.category !== category) return false;
      const attempted = Boolean(attemptStats[t.id]);
      if (statusFilter === "ATTEMPTED" && !attempted) return false;
      if (statusFilter === "UNATTEMPTED" && attempted) return false;
      if (q) {
        const hay = `${t.title} ${t.branch} ${t.category} ${t.subjects.join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [tests, attemptStats, branch, year, category, statusFilter, search]);

  const totalQuestions = useMemo(
    () => tests.reduce((sum, t) => sum + t.questionCount, 0),
    [tests]
  );

  return (
    <div className="min-h-screen bg-[#f5f7fa]">
      <Navbar />

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 space-y-6">
        {/* Hero / KPI Strip */}
        <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Available Papers</span>
              <FileText className="h-4 w-4 text-[#2b78e4]" />
            </div>
            <div className="mt-1.5 text-2xl font-bold text-slate-900">
              {loading ? "—" : tests.length}
            </div>
            <div className="mt-0.5 text-xs text-slate-500">
              {loading ? "Loading..." : `${totalQuestions.toLocaleString()} total questions`}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Tests Attempted</span>
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            </div>
            <div className="mt-1.5 text-2xl font-bold text-slate-900">
              {analytics ? analytics.totalAttempts : 0}
            </div>
            <div className="mt-0.5 text-xs text-slate-500">
              {analytics ? `${analytics.uniqueTestsAttempted} unique papers` : "Start your first test"}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Avg Score</span>
              <Award className="h-4 w-4 text-amber-500" />
            </div>
            <div className="mt-1.5 text-2xl font-bold text-slate-900">
              {analytics && analytics.totalAttempts > 0 ? `${analytics.avgScorePercentage}%` : "—"}
            </div>
            <div className="mt-0.5 text-xs text-slate-500">
              {analytics && analytics.totalAttempts > 0
                ? `Best: ${analytics.bestScorePercentage}%`
                : "No attempts yet"}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Overall Accuracy</span>
              <Target className="h-4 w-4 text-purple-600" />
            </div>
            <div className="mt-1.5 text-2xl font-bold text-slate-900">
              {analytics && analytics.totalAttempts > 0 ? `${analytics.overallAccuracy}%` : "—"}
            </div>
            <div className="mt-0.5 text-xs text-slate-500">
              <Link href="/analytics" className="text-[#2b78e4] hover:underline inline-flex items-center gap-1">
                <BarChart3 className="h-3 w-3" /> View Analytics
              </Link>
            </div>
          </div>
        </section>

        {/* Filter Bar */}
        <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            {/* Search */}
            <div className="relative flex-1 min-w-[220px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search papers, subjects, topics (e.g. Machine Learning, Analog, Mock)..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#2b78e4] focus:bg-white focus:outline-none"
              />
            </div>

            {/* Branch */}
            <div className="flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs font-medium">
              {(["ALL", "DA", "EC"] as const).map((b) => (
                <button
                  key={b}
                  type="button"
                  onClick={() => setBranch(b)}
                  className={`rounded-md px-3 py-1.5 transition-colors ${
                    branch === b
                      ? "bg-[#2b78e4] text-white shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {b === "ALL" ? "All Branches" : b}
                </button>
              ))}
            </div>

            {/* Year */}
            <div className="flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs font-medium">
              {[
                { key: "ALL" as const, label: "All Years" },
                { key: "gate_2026" as const, label: "GATE 2026" },
                { key: "gate_2025" as const, label: "GATE 2025" },
              ].map((y) => (
                <button
                  key={y.key}
                  type="button"
                  onClick={() => setYear(y.key)}
                  className={`rounded-md px-3 py-1.5 transition-colors ${
                    year === y.key
                      ? "bg-slate-800 text-white shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {y.label}
                </button>
              ))}
            </div>

            {/* Status */}
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as "ALL" | "ATTEMPTED" | "UNATTEMPTED")}
              className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 focus:border-[#2b78e4] focus:outline-none"
            >
              <option value="ALL">All Status</option>
              <option value="ATTEMPTED">Attempted</option>
              <option value="UNATTEMPTED">Unattempted</option>
            </select>
          </div>

          {/* Category pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`rounded-full px-3 py-1 text-xs font-medium border transition-colors ${
                  category === cat
                    ? "border-[#2b78e4] bg-blue-50 text-[#2b78e4]"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                {cat}
              </button>
            ))}
            <span className="ml-auto text-xs text-slate-500">
              Showing <strong>{filtered.length}</strong> of {tests.length} papers
            </span>
          </div>
        </section>

        {/* Test Grid */}
        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="h-44 animate-pulse rounded-xl border border-slate-200 bg-white p-4"
              />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-12 text-center">
            <BookOpen className="mx-auto h-10 w-10 text-slate-300" />
            <p className="mt-3 text-sm font-medium text-slate-700">No matching test papers found</p>
            <p className="mt-1 text-xs text-slate-500">Try clearing your search or category filters.</p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((test) => {
              const stat = attemptStats[test.id];
              return (
                <div
                  key={test.id}
                  className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-xs transition-shadow hover:shadow-md"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`rounded px-2 py-0.5 text-[11px] font-bold ${
                            test.branch === "DA"
                              ? "bg-indigo-50 text-indigo-700"
                              : "bg-sky-50 text-sky-700"
                          }`}
                        >
                          {test.branch}
                        </span>
                        <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                          {test.year === "gate_2026" ? "2026" : "2025"}
                        </span>
                        <span className="rounded bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700">
                          {test.category}
                        </span>
                      </div>

                      {stat && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                          <CheckCircle2 className="h-3 w-3" />
                          Best {stat.bestPercentage}%
                        </span>
                      )}
                    </div>

                    <h3 className="mt-2.5 text-sm font-semibold text-slate-900 line-clamp-2">
                      {test.title}
                    </h3>

                    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <FileText className="h-3.5 w-3.5" />
                        {test.questionCount} Qs
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Award className="h-3.5 w-3.5" />
                        {test.totalMarks} Marks
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" />
                        {test.durationMinutes} min
                      </span>
                    </div>
                  </div>

                  <div className="mt-4 flex items-center gap-2 pt-3 border-t border-slate-100">
                    <Link
                      href={`/test/${test.id}?mode=exam`}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#2b78e4] px-3 py-2 text-xs font-semibold text-white hover:bg-[#1d5fc2] transition-colors"
                    >
                      <Play className="h-3.5 w-3.5" />
                      Exam Mode
                    </Link>
                    <Link
                      href={`/test/${test.id}?mode=practice`}
                      className="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
                    >
                      <Sparkles className="h-3.5 w-3.5 text-amber-500" />
                      Practice
                    </Link>
                    {stat && (
                      <Link
                        href={`/results/${stat.lastAttemptId}`}
                        className="inline-flex items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-2 text-xs font-medium text-emerald-700 hover:bg-emerald-100 transition-colors"
                        title="View latest result"
                      >
                        Review
                      </Link>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
