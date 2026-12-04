import { NextResponse } from "next/server";
import { getTestCatalog } from "@/lib/tests";
import { getAllAttempts } from "@/lib/storage";

export async function GET() {
  const catalog = getTestCatalog();
  const attempts = getAllAttempts();

  const attemptStatsByTest: Record<
    string,
    { count: number; bestPercentage: number; lastAttemptId: string; lastSubmittedAt: string }
  > = {};

  for (const att of attempts) {
    const cur = attemptStatsByTest[att.testId];
    if (!cur) {
      attemptStatsByTest[att.testId] = {
        count: 1,
        bestPercentage: att.percentage,
        lastAttemptId: att.id,
        lastSubmittedAt: att.submittedAt,
      };
    } else {
      cur.count += 1;
      if (att.percentage > cur.bestPercentage) {
        cur.bestPercentage = att.percentage;
      }
    }
  }

  return NextResponse.json({
    tests: catalog,
    attemptStats: attemptStatsByTest,
  });
}
