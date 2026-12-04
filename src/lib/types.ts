export type Branch = "DA" | "EC";
export type Year = "gate_2025" | "gate_2026";
export type TestCategory =
  | "Full Syllabus"
  | "Advance"
  | "Basic"
  | "Mock"
  | "Subjectwise"
  | "Topicwise"
  | "Demo";

export type QuestionType = "MCQ" | "MSQ" | "NAT";

export interface RawOption {
  option: string;
  text: string;
  latex: string;
}

export interface RawQuestion {
  qnum: string;
  qtype: QuestionType;
  marks_right: string;
  marks_wrong: string;
  tags: string;
  question_text: string;
  question_latex: string;
  options: RawOption[];
  answer: string;
  solution_text: string;
  solution_latex: string;
}

export interface RawTestJson {
  num: number;
  title: string;
  path?: string;
  question_count: number;
  image_count: number;
  questions: RawQuestion[];
}

export interface TestSummary {
  id: string; // e.g. "DA/gate_2026/01_Advance_Level_Test-1_Full_Syllabus_GATE_2026_DA"
  branch: Branch;
  year: Year;
  folder: string;
  num: number;
  title: string;
  category: TestCategory;
  questionCount: number;
  imageCount: number;
  totalMarks: number;
  durationMinutes: number;
  subjects: string[];
}

export interface ClientQuestion {
  qnum: string;
  qtype: QuestionType;
  marksRight: number;
  marksWrong: number;
  subject: string;
  topic: string;
  tags: string;
  questionLatex: string;
  questionText: string;
  options: RawOption[];
  // Included only in practice mode or after submission
  answer?: string;
  solutionLatex?: string;
  solutionText?: string;
}

export type QuestionPaletteStatus =
  | "not_visited"
  | "not_answered"
  | "answered"
  | "marked"
  | "answered_marked";

export interface QuestionResult {
  qnum: string;
  qtype: QuestionType;
  subject: string;
  topic: string;
  marksRight: number;
  marksWrong: number;
  userAnswer: string;
  correctAnswer: string;
  isAttempted: boolean;
  isCorrect: boolean;
  marksAwarded: number;
  timeSpentSec: number;
  markedForReview: boolean;
}

export interface TestAttempt {
  id: string;
  testId: string;
  testTitle: string;
  branch: Branch;
  year: Year;
  category: TestCategory;
  mode: "exam" | "practice";
  startedAt: string;
  submittedAt: string;
  durationSec: number;
  timeTakenSec: number;
  totalMarks: number;
  maxMarks: number;
  percentage: number;
  accuracy: number;
  totalQuestions: number;
  attemptedCount: number;
  correctCount: number;
  incorrectCount: number;
  unattemptedCount: number;
  questionResults: QuestionResult[];
}

export interface SubjectStat {
  subject: string;
  total: number;
  attempted: number;
  correct: number;
  incorrect: number;
  accuracy: number;
  marksAwarded: number;
  maxMarks: number;
  avgTimeSec: number;
}

export interface QTypeStat {
  qtype: QuestionType;
  total: number;
  attempted: number;
  correct: number;
  incorrect: number;
  accuracy: number;
  marksAwarded: number;
  marksLostToNegative: number;
}

export interface AnalyticsSummary {
  totalAttempts: number;
  uniqueTestsAttempted: number;
  totalQuestionsSeen: number;
  totalQuestionsAttempted: number;
  totalCorrect: number;
  overallAccuracy: number;
  avgScorePercentage: number;
  bestScorePercentage: number;
  avgTimePerQuestionSec: number;
  totalStudyTimeSec: number;
  scoreTrend: {
    attemptId: string;
    date: string;
    testTitle: string;
    branch: Branch;
    percentage: number;
    accuracy: number;
  }[];
  branchStats: {
    branch: Branch;
    attempts: number;
    avgPercentage: number;
    accuracy: number;
  }[];
  qtypeStats: QTypeStat[];
  subjectStats: SubjectStat[];
  timeAnalysis: {
    avgCorrectTimeSec: number;
    avgIncorrectTimeSec: number;
    avgUnattemptedTimeSec: number;
  };
  recentAttempts: Omit<TestAttempt, "questionResults">[];
}
