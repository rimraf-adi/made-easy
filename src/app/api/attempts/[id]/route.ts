import { NextRequest, NextResponse } from "next/server";
import { deleteAttempt, getAttemptById } from "@/lib/storage";
import { getTestById } from "@/lib/tests";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const attempt = getAttemptById(id);
  if (!attempt) {
    return NextResponse.json({ error: "Attempt not found" }, { status: 404 });
  }

  const test = await getTestById(attempt.testId, true);
  return NextResponse.json({
    attempt,
    questions: test?.questions || [],
  });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const deleted = deleteAttempt(id);
  if (!deleted) {
    return NextResponse.json({ error: "Attempt not found" }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
