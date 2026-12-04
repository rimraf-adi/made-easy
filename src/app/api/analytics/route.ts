import { NextRequest, NextResponse } from "next/server";
import { computeAnalytics } from "@/lib/storage";

export async function GET(req: NextRequest) {
  const branch = req.nextUrl.searchParams.get("branch") || undefined;
  const analytics = computeAnalytics(branch);
  return NextResponse.json(analytics);
}
