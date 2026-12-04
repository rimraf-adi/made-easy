import fs from "fs";
import path from "path";
import staticCatalog from "@/data/catalog.json";
import {
  Branch,
  ClientQuestion,
  RawTestJson,
  TestCategory,
  TestSummary,
  Year,
} from "./types";
import { parseTags } from "./evaluator";

const ROOT_DIR = process.cwd();
const BRANCHES: Branch[] = ["DA", "EC"];
const YEARS: Year[] = ["gate_2026", "gate_2025"];
const GITHUB_RAW_BASE =
  process.env.GITHUB_RAW_BASE ||
  "https://raw.githubusercontent.com/rimraf-adi/made-easy/main";

function detectCategory(title: string): TestCategory {
  const lower = title.toLowerCase();
  if (lower.includes("demo")) return "Demo";
  if (lower.includes("advance")) return "Advance";
  if (lower.includes("basic")) return "Basic";
  if (lower.includes("mock")) return "Mock";
  if (lower.includes("subjectwise")) return "Subjectwise";
  if (lower.includes("topicwise")) return "Topicwise";
  if (lower.includes("full syllabus")) return "Full Syllabus";
  return "Full Syllabus";
}

function estimateDurationMinutes(questionCount: number, category: TestCategory): number {
  if (questionCount >= 65) return 180;
  if (category === "Subjectwise") return Math.max(45, Math.round(questionCount * 2.5));
  if (category === "Topicwise") return Math.max(30, Math.round(questionCount * 2.2));
  return Math.max(30, Math.round(questionCount * 2.7));
}

const globalForCatalog = globalThis as unknown as {
  __testCatalog?: TestSummary[];
};

export function getTestCatalog(): TestSummary[] {
  if (globalForCatalog.__testCatalog) {
    return globalForCatalog.__testCatalog;
  }

  const hasLocalData =
    fs.existsSync(path.join(ROOT_DIR, "DA")) || fs.existsSync(path.join(ROOT_DIR, "EC"));

  if (!hasLocalData) {
    globalForCatalog.__testCatalog = staticCatalog as TestSummary[];
    return globalForCatalog.__testCatalog;
  }

  const catalog: TestSummary[] = [];

  for (const branch of BRANCHES) {
    for (const year of YEARS) {
      const yearDir = path.join(ROOT_DIR, branch, year);
      if (!fs.existsSync(yearDir)) continue;

      const folders = fs
        .readdirSync(yearDir, { withFileTypes: true })
        .filter((d) => d.isDirectory())
        .map((d) => d.name)
        .sort();

      for (const folder of folders) {
        const testJsonPath = path.join(yearDir, folder, "test.json");
        if (!fs.existsSync(testJsonPath)) continue;

        try {
          const raw = JSON.parse(fs.readFileSync(testJsonPath, "utf-8")) as RawTestJson;
          const title = raw.title || folder.replace(/_/g, " ");
          const category = detectCategory(title);
          const questions = raw.questions || [];
          const totalMarks = questions.reduce(
            (sum, q) => sum + (parseFloat(q.marks_right) || 1),
            0
          );
          const subjectsSet = new Set<string>();
          for (const q of questions) {
            const { subject } = parseTags(q.tags, title);
            subjectsSet.add(subject);
          }

          catalog.push({
            id: `${branch}/${year}/${folder}`,
            branch,
            year,
            folder,
            num: raw.num || 0,
            title,
            category,
            questionCount: raw.question_count || questions.length,
            imageCount: raw.image_count || 0,
            totalMarks: Math.round(totalMarks * 100) / 100,
            durationMinutes: estimateDurationMinutes(questions.length, category),
            subjects: Array.from(subjectsSet),
          });
        } catch {
          // Skip malformed test.json
        }
      }
    }
  }

  globalForCatalog.__testCatalog =
    catalog.length > 0 ? catalog : (staticCatalog as TestSummary[]);
  return globalForCatalog.__testCatalog;
}

export async function getTestById(
  id: string,
  includeSolutions = false
): Promise<{ summary: TestSummary; questions: ClientQuestion[] } | null> {
  const parts = id.split("/").filter(Boolean);
  if (parts.length !== 3) return null;

  const [branch, year, folder] = parts;
  if (!BRANCHES.includes(branch as Branch) || !YEARS.includes(year as Year)) {
    return null;
  }

  // Prevent path traversal
  if (folder.includes("..") || folder.includes("/") || folder.includes("\\")) {
    return null;
  }

  let raw: RawTestJson | null = null;
  const testJsonPath = path.join(ROOT_DIR, branch, year, folder, "test.json");

  if (fs.existsSync(testJsonPath)) {
    raw = JSON.parse(fs.readFileSync(testJsonPath, "utf-8")) as RawTestJson;
  } else {
    const rawUrl = `${GITHUB_RAW_BASE}/${branch}/${year}/${encodeURIComponent(folder)}/test.json`;
    const res = await fetch(rawUrl, { next: { revalidate: 3600 } });
    if (!res.ok) return null;
    raw = (await res.json()) as RawTestJson;
  }

  const title = raw.title || folder.replace(/_/g, " ");
  const category = detectCategory(title);
  const rawQuestions = raw.questions || [];
  const totalMarks = rawQuestions.reduce(
    (sum, q) => sum + (parseFloat(q.marks_right) || 1),
    0
  );
  const subjectsSet = new Set<string>();

  const questions: ClientQuestion[] = rawQuestions.map((q) => {
    const { subject, topic } = parseTags(q.tags, title);
    subjectsSet.add(subject);

    const base: ClientQuestion = {
      qnum: q.qnum,
      qtype: q.qtype,
      marksRight: parseFloat(q.marks_right) || 1,
      marksWrong: parseFloat(q.marks_wrong) || 0,
      subject,
      topic,
      tags: q.tags,
      questionLatex: q.question_latex || q.question_text || "",
      questionText: q.question_text || "",
      options: q.options || [],
    };

    if (includeSolutions) {
      base.answer = q.answer;
      base.solutionLatex = q.solution_latex || q.solution_text || "";
      base.solutionText = q.solution_text || "";
    }

    return base;
  });

  const summary: TestSummary = {
    id: `${branch}/${year}/${folder}`,
    branch: branch as Branch,
    year: year as Year,
    folder,
    num: raw.num || 0,
    title,
    category,
    questionCount: raw.question_count || questions.length,
    imageCount: raw.image_count || 0,
    totalMarks: Math.round(totalMarks * 100) / 100,
    durationMinutes: estimateDurationMinutes(questions.length, category),
    subjects: Array.from(subjectsSet),
  };

  return { summary, questions };
}
