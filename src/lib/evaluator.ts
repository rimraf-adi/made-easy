import { QuestionType } from "./types";

export function parseTags(tags: string, testTitle: string): { subject: string; topic: string } {
  const parts = (tags || "")
    .split("•")
    .map((s) => s.trim())
    .filter(Boolean);

  const section = parts[0] || "Technical";
  // If section is General Aptitude, that's a clear subject
  if (section.toLowerCase().includes("general aptitude")) {
    return { subject: "General Aptitude", topic: "General Aptitude" };
  }

  // Try to extract subject from test title if it's a Subjectwise or Topicwise test
  const titleMatch = testTitle.match(
    /(?:Subjectwise|Topicwise)\s+Test-\d+\s+Part\s+Syllabus\s+GATE\s+\d+\s+(?:DA|EC)\s+(.+?)(?:\s*[-–]\s*\d+|\s+Part-\d+)?$/i
  );
  if (titleMatch && titleMatch[1]) {
    const cleanTopic = titleMatch[1].replace(/__+/g, " & ").replace(/_/g, " ").trim();
    return { subject: cleanTopic, topic: cleanTopic };
  }

  const rawBranch = parts[1] || section;
  return {
    subject: section === "Technical" ? "Technical (Core)" : section,
    topic: rawBranch,
  };
}

function parseRange(str: string): [number, number] | null {
  // Match "0.55 to 0.58" or "-1.5 to 1.5"
  const toMatch = str.match(/(-?\d+(?:\.\d+)?)\s+to\s+(-?\d+(?:\.\d+)?)/i);
  if (toMatch) {
    const a = parseFloat(toMatch[1]);
    const b = parseFloat(toMatch[2]);
    if (!Number.isNaN(a) && !Number.isNaN(b)) {
      return [Math.min(a, b), Math.max(a, b)];
    }
  }
  // Match "[0.55 - 0.66]" or "(4999 - 5001)"
  const bracketMatch = str.match(/[\[(]\s*(-?\d+(?:\.\d+)?)\s*[-–]\s*(-?\d+(?:\.\d+)?)\s*[\])]/);
  if (bracketMatch) {
    const a = parseFloat(bracketMatch[1]);
    const b = parseFloat(bracketMatch[2]);
    if (!Number.isNaN(a) && !Number.isNaN(b)) {
      return [Math.min(a, b), Math.max(a, b)];
    }
  }
  return null;
}

export function evaluateAnswer(
  qtype: QuestionType,
  userAnswer: string,
  correctAnswer: string,
  solutionText = ""
): boolean {
  const userTrim = (userAnswer || "").trim();
  const corrTrim = (correctAnswer || "").trim();

  if (!userTrim || !corrTrim) return false;

  if (qtype === "MCQ") {
    return userTrim.toUpperCase() === corrTrim.toUpperCase();
  }

  if (qtype === "MSQ") {
    const userSet = new Set(
      userTrim
        .toUpperCase()
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
    );
    const corrSet = new Set(
      corrTrim
        .toUpperCase()
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
    );
    if (userSet.size === 0 || userSet.size !== corrSet.size) return false;
    for (const item of userSet) {
      if (!corrSet.has(item)) return false;
    }
    return true;
  }

  // NAT evaluation
  const userNum = Number(userTrim);
  if (Number.isNaN(userNum)) return false;

  const ansRange = parseRange(corrTrim);
  if (ansRange) {
    return userNum >= ansRange[0] - 1e-6 && userNum <= ansRange[1] + 1e-6;
  }

  const solRange = parseRange(solutionText);
  if (solRange) {
    // Only use solution range if correctAnswer is inside it (sanity check)
    const corrNum = Number(corrTrim);
    if (!Number.isNaN(corrNum) && corrNum >= solRange[0] - 1e-6 && corrNum <= solRange[1] + 1e-6) {
      return userNum >= solRange[0] - 1e-6 && userNum <= solRange[1] + 1e-6;
    }
  }

  const corrNum = Number(corrTrim);
  if (!Number.isNaN(corrNum)) {
    const tol = Number.isInteger(corrNum) && !corrTrim.includes(".") ? 1e-6 : 0.01 + 1e-6;
    return Math.abs(userNum - corrNum) <= tol;
  }

  return userTrim.toLowerCase() === corrTrim.toLowerCase();
}
