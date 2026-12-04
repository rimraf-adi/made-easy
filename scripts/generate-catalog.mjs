import fs from "fs";
import path from "path";

const ROOT_DIR = process.cwd();
const BRANCHES = ["DA", "EC"];
const YEARS = ["gate_2026", "gate_2025"];

function detectCategory(title) {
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

function estimateDurationMinutes(questionCount, category) {
  if (questionCount >= 65) return 180;
  if (category === "Subjectwise") return Math.max(45, Math.round(questionCount * 2.5));
  if (category === "Topicwise") return Math.max(30, Math.round(questionCount * 2.2));
  return Math.max(30, Math.round(questionCount * 2.7));
}

function parseSubject(tags, testTitle) {
  const parts = (tags || "")
    .split("•")
    .map((s) => s.trim())
    .filter(Boolean);
  const section = parts[0] || "Technical";
  if (section.toLowerCase().includes("general aptitude")) {
    return "General Aptitude";
  }
  const titleMatch = testTitle.match(
    /(?:Subjectwise|Topicwise)\s+Test-\d+\s+Part\s+Syllabus\s+GATE\s+\d+\s+(?:DA|EC)\s+(.+?)(?:\s*[-–]\s*\d+|\s+Part-\d+)?$/i
  );
  if (titleMatch && titleMatch[1]) {
    return titleMatch[1].replace(/__+/g, " & ").replace(/_/g, " ").trim();
  }
  return section === "Technical" ? "Technical (Core)" : section;
}

const catalog = [];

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

      const raw = JSON.parse(fs.readFileSync(testJsonPath, "utf-8"));
      const title = raw.title || folder.replace(/_/g, " ");
      const category = detectCategory(title);
      const questions = raw.questions || [];
      const totalMarks = questions.reduce(
        (sum, q) => sum + (parseFloat(q.marks_right) || 1),
        0
      );
      const subjectsSet = new Set();
      for (const q of questions) {
        subjectsSet.add(parseSubject(q.tags, title));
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
    }
  }
}

const outDir = path.join(ROOT_DIR, "src", "data");
fs.mkdirSync(outDir, { recursive: true });
const outFile = path.join(outDir, "catalog.json");
fs.writeFileSync(outFile, JSON.stringify(catalog), "utf-8");
console.log(`Generated ${catalog.length} tests -> ${outFile} (${fs.statSync(outFile).size} bytes)`);
