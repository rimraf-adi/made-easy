import { NextResponse } from "next/server";
import { getTestCatalog } from "@/lib/tests";

export async function GET() {
  const catalog = getTestCatalog();
  return NextResponse.json({
    tests: catalog,
  });
}
