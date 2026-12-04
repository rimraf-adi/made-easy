import { NextRequest, NextResponse } from "next/server";
import { getTestById } from "@/lib/tests";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ slug: string[] }> }
) {
  const { slug } = await context.params;
  const id = slug.join("/");
  const mode = req.nextUrl.searchParams.get("mode");
  const includeSolutions = mode === "practice" || req.nextUrl.searchParams.get("solutions") === "1";

  const test = await getTestById(id, includeSolutions);
  if (!test) {
    return NextResponse.json({ error: "Test not found" }, { status: 404 });
  }

  return NextResponse.json(test);
}
