"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import LatexRenderer from "@/components/LatexRenderer";
import ScientificCalculator from "@/components/ScientificCalculator";
import {
  clearDraft,
  loadDraft,
  saveClientAttempt,
  saveDraft,
} from "@/lib/clientStorage";
import { ClientQuestion, QuestionPaletteStatus, TestSummary } from "@/lib/types";
import { evaluateAnswer } from "@/lib/evaluator";
import {
  Calculator,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  FileText,
  HelpCircle,
  User,
  X,
  CheckCircle2,
  XCircle,
} from "lucide-react";

function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export default function TestSimulatorPage() {
  const params = useParams<{ slug: string[] }>();
  const searchParams = useSearchParams();
  const router = useRouter();

  const testId = (params?.slug || []).join("/");
  const mode = searchParams.get("mode") === "practice" ? "practice" : "exam";

  const [summary, setSummary] = useState<TestSummary | null>(null);
  const [questions, setQuestions] = useState<ClientQuestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // CBT State
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [visited, setVisited] = useState<Record<string, boolean>>({});
  const [marked, setMarked] = useState<Record<string, boolean>>({});
  const [timeSpent, setTimeSpent] = useState<Record<string, number>>({});
  const [startedAt] = useState<string>(() => new Date().toISOString());

  // Timer & UI toggles
  const [secondsLeft, setSecondsLeft] = useState<number>(0);
  const [elapsedSec, setElapsedSec] = useState<number>(0);
  const [calcOpen, setCalcOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [instructionsOpen, setInstructionsOpen] = useState(false);
  const [paperModalOpen, setPaperModalOpen] = useState(false);
  const [submitModalOpen, setSubmitModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [revealedSolution, setRevealedSolution] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!testId) return;
    setLoading(true);
    fetch(`/api/tests/${testId}?mode=${mode}`)
      .then((res) => {
        if (!res.ok) throw new Error("Failed to load test");
        return res.json();
      })
      .then((data) => {
        setSummary(data.summary);
        setQuestions(data.questions || []);
        const defaultSec = (data.summary?.durationMinutes || 180) * 60;
        const draft = data.summary?.id ? loadDraft(data.summary.id, mode) : null;
        if (draft) {
          setAnswers(draft.answers || {});
          setVisited(draft.visited || {});
          setMarked(draft.marked || {});
          setTimeSpent(draft.timeSpent || {});
          setCurrentIdx(draft.currentIdx || 0);
          setSecondsLeft(
            typeof draft.secondsLeft === "number" ? draft.secondsLeft : defaultSec
          );
          setElapsedSec(draft.elapsedSec || 0);
        } else {
          setSecondsLeft(defaultSec);
          if (data.questions?.[0]) {
            setVisited({ [data.questions[0].qnum]: true });
          }
        }
      })
      .catch((err) => setError(err.message || "Error loading test"))
      .finally(() => setLoading(false));
  }, [testId, mode]);

  const currentQ = questions[currentIdx];

  // Mark current question as visited whenever index changes
  useEffect(() => {
    if (currentQ) {
      setVisited((prev) => (prev[currentQ.qnum] ? prev : { ...prev, [currentQ.qnum]: true }));
    }
  }, [currentQ]);

  const handleSubmitTest = useCallback(async () => {
    if (!summary || submitting) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/attempts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          testId: summary.id,
          mode,
          startedAt,
          timeTakenSec: elapsedSec,
          answers,
          timeSpent,
          marked,
        }),
      });
      const data = await res.json();
      if (res.ok && data.attempt?.id) {
        saveClientAttempt(data.attempt);
        clearDraft(summary.id, mode);
        router.push(`/results/${data.attempt.id}`);
      } else {
        setSubmitting(false);
        alert("Failed to submit test. Please try again.");
      }
    } catch {
      setSubmitting(false);
      alert("Network error while submitting.");
    }
  }, [summary, submitting, mode, startedAt, elapsedSec, answers, timeSpent, marked, router]);

  // Auto-save exam draft to localStorage
  useEffect(() => {
    if (loading || !summary || submitting) return;
    saveDraft(summary.id, mode, {
      answers,
      visited,
      marked,
      timeSpent,
      currentIdx,
      secondsLeft,
      elapsedSec,
      updatedAt: new Date().toISOString(),
    });
  }, [loading, summary, submitting, mode, answers, visited, marked, currentIdx, secondsLeft, elapsedSec, timeSpent]);

  // Countdown + per-question time tracking
  useEffect(() => {
    if (loading || !summary || submitting) return;
    const timer = setInterval(() => {
      setElapsedSec((prev) => prev + 1);
      if (currentQ) {
        setTimeSpent((prev) => ({
          ...prev,
          [currentQ.qnum]: (prev[currentQ.qnum] || 0) + 1,
        }));
      }
      if (mode === "exam") {
        setSecondsLeft((prev) => {
          if (prev <= 1) {
            clearInterval(timer);
            handleSubmitTest();
            return 0;
          }
          return prev - 1;
        });
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [loading, summary, submitting, currentQ, mode, handleSubmitTest]);

  // Group sections
  const sections = useMemo(() => {
    const map = new Map<string, { name: string; firstIdx: number; count: number }>();
    questions.forEach((q, idx) => {
      const sec = q.subject || "Technical";
      const existing = map.get(sec);
      if (!existing) {
        map.set(sec, { name: sec, firstIdx: idx, count: 1 });
      } else {
        existing.count += 1;
      }
    });
    return Array.from(map.values());
  }, [questions]);

  const getStatus = (qnum: string): QuestionPaletteStatus => {
    const isAnswered = Boolean((answers[qnum] || "").trim());
    const isMarked = Boolean(marked[qnum]);
    const isVisited = Boolean(visited[qnum]);

    if (isAnswered && isMarked) return "answered_marked";
    if (isMarked) return "marked";
    if (isAnswered) return "answered";
    if (isVisited) return "not_answered";
    return "not_visited";
  };

  const statusCounts = useMemo(() => {
    const counts = {
      answered: 0,
      not_answered: 0,
      not_visited: 0,
      marked: 0,
      answered_marked: 0,
    };
    for (const q of questions) {
      counts[getStatus(q.qnum)] += 1;
    }
    return counts;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [questions, answers, marked, visited]);

  const setAnswerForCurrent = (val: string) => {
    if (!currentQ) return;
    setAnswers((prev) => ({ ...prev, [currentQ.qnum]: val }));
  };

  const toggleMsqOption = (optLetter: string) => {
    if (!currentQ) return;
    const cur = (answers[currentQ.qnum] || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const set = new Set(cur);
    if (set.has(optLetter)) set.delete(optLetter);
    else set.add(optLetter);
    const sorted = Array.from(set).sort().join(",");
    setAnswerForCurrent(sorted);
  };

  const handleSaveAndNext = () => {
    if (currentQ && marked[currentQ.qnum]) {
      setMarked((prev) => ({ ...prev, [currentQ.qnum]: false }));
    }
    if (currentIdx < questions.length - 1) {
      setCurrentIdx((i) => i + 1);
    }
  };

  const handleMarkForReviewAndNext = () => {
    if (!currentQ) return;
    setMarked((prev) => ({ ...prev, [currentQ.qnum]: true }));
    if (currentIdx < questions.length - 1) {
      setCurrentIdx((i) => i + 1);
    }
  };

  const handleClearResponse = () => {
    if (!currentQ) return;
    setAnswers((prev) => {
      const copy = { ...prev };
      delete copy[currentQ.qnum];
      return copy;
    });
    setMarked((prev) => {
      const copy = { ...prev };
      delete copy[currentQ.qnum];
      return copy;
    });
  };

  const badgeClassForStatus = (st: QuestionPaletteStatus) => {
    switch (st) {
      case "answered":
        return "gate-badge-answered";
      case "not_answered":
        return "gate-badge-not-answered";
      case "marked":
        return "gate-badge-marked";
      case "answered_marked":
        return "gate-badge-answered-marked";
      default:
        return "gate-badge-not-visited";
    }
  };

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-[#f5f7fa]">
        <div className="text-center space-y-2">
          <div className="h-8 w-8 mx-auto animate-spin rounded-full border-4 border-[#2b78e4] border-t-transparent" />
          <p className="text-sm font-medium text-slate-600">Loading GATE CBT Environment...</p>
        </div>
      </div>
    );
  }

  if (error || !summary || !currentQ) {
    return (
      <div className="flex h-screen flex-col items-center justify-center bg-[#f5f7fa] p-6 text-center">
        <p className="text-base font-semibold text-red-600">{error || "Test not found"}</p>
        <Link href="/" className="mt-4 rounded-lg bg-[#2b78e4] px-4 py-2 text-sm text-white">
          Back to Catalog
        </Link>
      </div>
    );
  }

  const currentUserAns = answers[currentQ.qnum] || "";
  const currentIsRevealed = mode === "practice" && revealedSolution[currentQ.qnum];
  const currentPracticeCorrect =
    currentIsRevealed && currentQ.answer
      ? evaluateAnswer(currentQ.qtype, currentUserAns, currentQ.answer, currentQ.solutionText || "")
      : false;

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-white text-slate-900 select-none">
      {/* Top Dark Bar (TCS iON style) */}
      <header className="flex h-10 shrink-0 items-center justify-between bg-[#2d343e] px-3 text-white">
        <div className="flex items-center gap-2 min-w-0">
          <span className="truncate text-xs sm:text-sm font-semibold text-amber-300">
            {summary.title}
          </span>
          <span
            className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
              mode === "practice" ? "bg-emerald-600 text-white" : "bg-blue-600 text-white"
            }`}
          >
            {mode}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setInstructionsOpen(true)}
            className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs hover:bg-slate-700"
          >
            <HelpCircle className="h-3.5 w-3.5 text-sky-400" />
            <span className="hidden sm:inline">Instructions</span>
          </button>
          <button
            type="button"
            onClick={() => setPaperModalOpen(true)}
            className="inline-flex items-center gap-1 rounded border border-amber-400/60 bg-slate-800 px-2 py-1 text-xs hover:bg-slate-700"
          >
            <FileText className="h-3.5 w-3.5 text-emerald-400" />
            <span className="hidden sm:inline">Question Paper</span>
          </button>
          <Link
            href="/"
            className="rounded px-2 py-1 text-xs text-slate-300 hover:bg-slate-700 hover:text-white"
          >
            Exit
          </Link>
        </div>
      </header>

      {/* Sub-header: Sections + Calculator + Timer */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-300 bg-[#f1f5f9] px-3 py-1.5">
        <div className="flex items-center gap-2 overflow-x-auto">
          <span className="rounded bg-[#2b78e4] px-2.5 py-1 text-xs font-semibold text-white">
            {summary.branch} GATE {summary.year === "gate_2026" ? "2026" : "2025"}
          </span>
          <span className="text-[11px] font-medium text-slate-500">Sections:</span>
          {sections.map((sec) => {
            const isActive = (currentQ.subject || "Technical") === sec.name;
            return (
              <button
                key={sec.name}
                type="button"
                onClick={() => setCurrentIdx(sec.firstIdx)}
                className={`rounded px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                  isActive
                    ? "bg-[#2b78e4] text-white shadow-xs"
                    : "bg-white text-slate-700 border border-slate-300 hover:bg-slate-50"
                }`}
              >
                {sec.name} ({sec.count})
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setCalcOpen((o) => !o)}
            className="inline-flex items-center gap-1 rounded border border-orange-500 bg-orange-500 px-2.5 py-1 text-xs font-semibold text-white hover:bg-orange-600 shadow-xs"
            title="Open GATE Scientific Calculator"
          >
            <Calculator className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Calculator</span>
          </button>

          <div
            className={`flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-bold font-mono ${
              mode === "exam" && secondsLeft < 300
                ? "bg-red-100 text-red-700"
                : "bg-white text-slate-800 border border-slate-300"
            }`}
          >
            <Clock className="h-3.5 w-3.5 text-[#2b78e4]" />
            {mode === "exam"
              ? `Time Left : ${formatClock(secondsLeft)}`
              : `Elapsed : ${formatClock(elapsedSec)}`}
          </div>
        </div>
      </div>

      {/* Main Split Body */}
      <div className="flex flex-1 min-h-0 overflow-hidden">
        {/* Left/Center Question Area */}
        <div className="flex flex-1 flex-col min-w-0">
          {/* Question Type & Marks Bar */}
          <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-1.5 text-xs">
            <div className="flex items-center gap-2 font-semibold text-slate-700">
              <span>Question Type:</span>
              <span className="rounded bg-blue-100 px-2 py-0.5 text-[#1d5fc2]">
                {currentQ.qtype}
              </span>
            </div>
            <div className="flex items-center gap-3 text-xs">
              <span className="text-emerald-700 font-semibold">
                +{currentQ.marksRight} Marks
              </span>
              <span className="text-red-600 font-semibold">
                {currentQ.marksWrong > 0 ? `-${currentQ.marksWrong} Negative` : "No Negative"}
              </span>
            </div>
          </div>

          {/* Question No Header */}
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2 bg-white">
            <div className="text-sm font-bold text-slate-900">
              Question No. {currentQ.qnum}
            </div>
            <div className="text-xs text-slate-500">
              Time on Q: <span className="font-mono font-semibold">{timeSpent[currentQ.qnum] || 0}s</span>
            </div>
          </div>

          {/* Scrollable Question + Options */}
          <div className="flex-1 overflow-y-auto px-5 py-4 select-text">
            <div className="max-w-4xl space-y-5">
              <LatexRenderer
                content={currentQ.questionLatex}
                testId={summary.id}
                className="text-[15px] text-slate-900"
              />

              {/* MCQ Options */}
              {currentQ.qtype === "MCQ" && (
                <div className="space-y-2.5 pt-2">
                  {currentQ.options.map((opt) => {
                    const selected = currentUserAns === opt.option;
                    return (
                      <label
                        key={opt.option}
                        className={`flex items-start gap-3 rounded-lg border p-3 cursor-pointer transition-colors ${
                          selected
                            ? "border-[#2b78e4] bg-blue-50/70"
                            : "border-slate-200 bg-white hover:bg-slate-50"
                        }`}
                      >
                        <input
                          type="radio"
                          name={`q-${currentQ.qnum}`}
                          checked={selected}
                          onChange={() => setAnswerForCurrent(opt.option)}
                          className="mt-1 h-4 w-4 accent-[#2b78e4]"
                        />
                        <span className="font-semibold text-sm text-slate-700 mt-0.5">
                          ({opt.option})
                        </span>
                        <div className="flex-1 text-sm text-slate-900">
                          <LatexRenderer content={opt.latex || opt.text} testId={summary.id} />
                        </div>
                      </label>
                    );
                  })}
                </div>
              )}

              {/* MSQ Options */}
              {currentQ.qtype === "MSQ" && (
                <div className="space-y-2.5 pt-2">
                  <p className="text-xs font-medium text-indigo-700 bg-indigo-50 px-2.5 py-1 rounded inline-block">
                    Multiple Select Question — Select all correct options
                  </p>
                  {currentQ.options.map((opt) => {
                    const selectedSet = new Set(
                      currentUserAns
                        .split(",")
                        .map((s) => s.trim())
                        .filter(Boolean)
                    );
                    const selected = selectedSet.has(opt.option);
                    return (
                      <label
                        key={opt.option}
                        className={`flex items-start gap-3 rounded-lg border p-3 cursor-pointer transition-colors ${
                          selected
                            ? "border-[#2b78e4] bg-blue-50/70"
                            : "border-slate-200 bg-white hover:bg-slate-50"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={selected}
                          onChange={() => toggleMsqOption(opt.option)}
                          className="mt-1 h-4 w-4 accent-[#2b78e4]"
                        />
                        <span className="font-semibold text-sm text-slate-700 mt-0.5">
                          ({opt.option})
                        </span>
                        <div className="flex-1 text-sm text-slate-900">
                          <LatexRenderer content={opt.latex || opt.text} testId={summary.id} />
                        </div>
                      </label>
                    );
                  })}
                </div>
              )}

              {/* NAT Numeric Input + Virtual Keypad */}
              {currentQ.qtype === "NAT" && (
                <div className="pt-2 space-y-3 max-w-xs">
                  <label className="block text-xs font-semibold text-slate-700">
                    Enter Numerical Answer:
                  </label>
                  <input
                    type="text"
                    value={currentUserAns}
                    onChange={(e) => {
                      const v = e.target.value;
                      if (/^-?\d*\.?\d*$/.test(v)) {
                        setAnswerForCurrent(v);
                      }
                    }}
                    placeholder="e.g. 12.5"
                    className="w-full rounded border-2 border-slate-300 bg-white px-3 py-2 font-mono text-base font-semibold text-slate-900 focus:border-[#2b78e4] focus:outline-none"
                  />
                  {/* Virtual Keypad */}
                  <div className="rounded-lg border border-slate-300 bg-slate-100 p-2 grid grid-cols-3 gap-1.5">
                    {["7", "8", "9", "4", "5", "6", "1", "2", "3", "0", ".", "-"].map((k) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => {
                          if (k === "-") {
                            setAnswerForCurrent(
                              currentUserAns.startsWith("-")
                                ? currentUserAns.slice(1)
                                : "-" + currentUserAns
                            );
                          } else if (k === "." && currentUserAns.includes(".")) {
                            return;
                          } else {
                            setAnswerForCurrent(currentUserAns + k);
                          }
                        }}
                        className="h-9 rounded border border-slate-300 bg-white text-sm font-semibold hover:bg-slate-50 active:bg-slate-200"
                      >
                        {k}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setAnswerForCurrent(currentUserAns.slice(0, -1))}
                      className="col-span-2 h-9 rounded border border-amber-300 bg-amber-50 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                    >
                      Backspace
                    </button>
                    <button
                      type="button"
                      onClick={() => setAnswerForCurrent("")}
                      className="h-9 rounded border border-red-300 bg-red-50 text-xs font-semibold text-red-700 hover:bg-red-100"
                    >
                      Clear
                    </button>
                  </div>
                </div>
              )}

              {/* Practice Mode Instant Check */}
              {mode === "practice" && (
                <div className="pt-4 border-t border-slate-200 space-y-3">
                  <button
                    type="button"
                    onClick={() =>
                      setRevealedSolution((prev) => ({
                        ...prev,
                        [currentQ.qnum]: !prev[currentQ.qnum],
                      }))
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-600 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    {currentIsRevealed ? "Hide Solution" : "Check Answer & Solution"}
                  </button>

                  {currentIsRevealed && (
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-2">
                      <div className="flex items-center gap-2 text-sm font-bold">
                        {currentUserAns ? (
                          currentPracticeCorrect ? (
                            <span className="inline-flex items-center gap-1 text-emerald-700">
                              <CheckCircle2 className="h-4 w-4" /> Correct!
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-red-600">
                              <XCircle className="h-4 w-4" /> Incorrect
                            </span>
                          )
                        ) : null}
                        <span className="text-slate-800">
                          Correct Answer: <code className="text-[#1d5fc2]">{currentQ.answer}</code>
                        </span>
                      </div>
                      <LatexRenderer
                        content={currentQ.solutionLatex || currentQ.solutionText || ""}
                        testId={summary.id}
                        className="text-sm text-slate-800"
                      />
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Bottom Action Bar (TCS iON style) */}
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-slate-300 bg-[#f8fafc] px-4 py-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleMarkForReviewAndNext}
                className="rounded border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                Mark for Review &amp; Next
              </button>
              <button
                type="button"
                onClick={handleClearResponse}
                className="rounded border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                Clear Response
              </button>
              <button
                type="button"
                disabled={currentIdx === 0}
                onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                className="rounded border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40"
              >
                Previous
              </button>
            </div>

            <button
              type="button"
              onClick={handleSaveAndNext}
              className="rounded bg-[#2b78e4] px-5 py-1.5 text-xs font-semibold text-white hover:bg-[#1d5fc2] shadow-xs"
            >
              {currentIdx === questions.length - 1 ? "Save" : "Save & Next"}
            </button>
          </div>
        </div>

        {/* Collapse Sidebar Toggle */}
        <button
          type="button"
          onClick={() => setSidebarOpen((o) => !o)}
          className="flex w-4 shrink-0 items-center justify-center border-l border-r border-slate-300 bg-slate-800 text-white hover:bg-slate-700"
          title={sidebarOpen ? "Hide Question Palette" : "Show Question Palette"}
        >
          {sidebarOpen ? (
            <ChevronRight className="h-3.5 w-3.5" />
          ) : (
            <ChevronLeft className="h-3.5 w-3.5" />
          )}
        </button>

        {/* Right Question Palette Sidebar */}
        {sidebarOpen && (
          <aside className="flex w-64 sm:w-72 shrink-0 flex-col bg-[#f8fafc] border-l border-slate-200">
            {/* Candidate Strip */}
            <div className="flex items-center gap-2.5 border-b border-slate-200 bg-white px-3 py-2">
              <div className="flex h-10 w-10 items-center justify-center rounded border border-slate-300 bg-slate-100 text-slate-500">
                <User className="h-6 w-6" />
              </div>
              <div>
                <div className="text-xs font-bold text-slate-900">GATE Aspirant</div>
                <div className="text-[11px] text-slate-500">
                  {summary.branch} • {summary.questionCount} Questions
                </div>
              </div>
            </div>

            {/* Status Legend */}
            <div className="grid grid-cols-2 gap-x-2 gap-y-2 border-b border-slate-200 bg-white px-3 py-2.5 text-[11px]">
              <div className="flex items-center gap-1.5">
                <span className="gate-badge gate-badge-answered h-6 w-6 shrink-0 text-[11px]">
                  {statusCounts.answered}
                </span>
                <span className="text-slate-700 leading-tight">Answered</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="gate-badge gate-badge-not-answered h-6 w-6 shrink-0 text-[11px]">
                  {statusCounts.not_answered}
                </span>
                <span className="text-slate-700 leading-tight">Not Answered</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="gate-badge gate-badge-not-visited h-6 w-6 shrink-0 text-[11px]">
                  {statusCounts.not_visited}
                </span>
                <span className="text-slate-700 leading-tight">Not Visited</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="gate-badge gate-badge-marked h-6 w-6 shrink-0 text-[11px]">
                  {statusCounts.marked}
                </span>
                <span className="text-slate-700 leading-tight">Marked for Review</span>
              </div>
              <div className="col-span-2 flex items-center gap-1.5">
                <span className="gate-badge gate-badge-answered-marked h-6 w-6 shrink-0 text-[11px]">
                  {statusCounts.answered_marked}
                </span>
                <span className="text-slate-700 leading-tight">
                  Answered &amp; Marked for Review
                </span>
              </div>
            </div>

            {/* Section Header */}
            <div className="bg-[#3b82f6] px-3 py-1.5 text-xs font-semibold text-white">
              {currentQ.subject || "Questions"} — Choose a Question
            </div>

            {/* Question Grid */}
            <div className="flex-1 overflow-y-auto p-3">
              <div className="grid grid-cols-4 sm:grid-cols-5 gap-2">
                {questions.map((q, idx) => {
                  const st = getStatus(q.qnum);
                  const isCurrent = idx === currentIdx;
                  return (
                    <button
                      key={q.qnum}
                      type="button"
                      onClick={() => setCurrentIdx(idx)}
                      className={`gate-badge h-8 w-full ${badgeClassForStatus(st)} ${
                        isCurrent ? "ring-2 ring-amber-400 ring-offset-1" : ""
                      }`}
                    >
                      {q.qnum}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Submit Button */}
            <div className="border-t border-slate-200 bg-white p-3">
              <button
                type="button"
                onClick={() => setSubmitModalOpen(true)}
                className="w-full rounded bg-[#2b78e4] py-2 text-xs font-bold text-white hover:bg-[#1d5fc2] shadow-xs"
              >
                Submit Test
              </button>
            </div>
          </aside>
        )}
      </div>

      {/* Floating Draggable GATE Scientific Calculator */}
      <ScientificCalculator open={calcOpen} onClose={() => setCalcOpen(false)} />

      {/* Instructions Modal */}
      {instructionsOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-xl bg-white p-5 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b pb-2">
              <h3 className="text-base font-bold text-slate-900">GATE CBT Instructions</h3>
              <button type="button" onClick={() => setInstructionsOpen(false)}>
                <X className="h-5 w-5 text-slate-500" />
              </button>
            </div>
            <ul className="space-y-2 text-xs text-slate-700 list-disc pl-4">
              <li>
                <strong>MCQ:</strong> Single correct option. Negative marking applies as indicated.
              </li>
              <li>
                <strong>MSQ:</strong> Multiple Select Question. All correct options must be selected for marks.
              </li>
              <li>
                <strong>NAT:</strong> Numerical Answer Type. Enter value using keyboard or virtual keypad.
              </li>
              <li>
                <strong>Answered &amp; Marked for Review</strong> responses are evaluated if submitted.
              </li>
              <li>
                Use the <strong>Calculator</strong> button in the top bar for the GATE Scientific Calculator.
              </li>
            </ul>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setInstructionsOpen(false)}
                className="rounded-lg bg-[#2b78e4] px-4 py-1.5 text-xs font-semibold text-white"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Question Paper Overview Modal */}
      {paperModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="flex max-h-[85vh] w-full max-w-3xl flex-col rounded-xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b px-5 py-3">
              <h3 className="text-sm font-bold text-slate-900">
                Question Paper Overview ({questions.length} Questions)
              </h3>
              <button type="button" onClick={() => setPaperModalOpen(false)}>
                <X className="h-5 w-5 text-slate-500" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto divide-y divide-slate-200 px-5 py-3">
              {questions.map((q, idx) => (
                <div key={q.qnum} className="py-3 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#2b78e4]">
                      Q.{q.qnum} ({q.qtype}, +{q.marksRight} / -{q.marksWrong})
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setCurrentIdx(idx);
                        setPaperModalOpen(false);
                      }}
                      className="rounded bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-[#2b78e4] hover:bg-blue-100"
                    >
                      Jump to Q.{q.qnum}
                    </button>
                  </div>
                  <LatexRenderer
                    content={q.questionLatex}
                    testId={summary.id}
                    className="text-xs text-slate-800"
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Submit Confirmation Modal */}
      {submitModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-5 shadow-xl space-y-4">
            <h3 className="text-base font-bold text-slate-900">Submit Test?</h3>
            <div className="grid grid-cols-2 gap-2 rounded-lg bg-slate-50 p-3 text-xs">
              <div>
                Answered: <strong>{statusCounts.answered}</strong>
              </div>
              <div>
                Not Answered: <strong>{statusCounts.not_answered}</strong>
              </div>
              <div>
                Marked for Review: <strong>{statusCounts.marked}</strong>
              </div>
              <div>
                Answered &amp; Marked: <strong>{statusCounts.answered_marked}</strong>
              </div>
              <div>
                Not Visited: <strong>{statusCounts.not_visited}</strong>
              </div>
              <div>
                Time Elapsed: <strong>{formatClock(elapsedSec)}</strong>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSubmitModalOpen(false)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Resume Test
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleSubmitTest}
                className="rounded-lg bg-[#2b78e4] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1d5fc2] disabled:opacity-50"
              >
                {submitting ? "Submitting..." : "Confirm & Submit"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
