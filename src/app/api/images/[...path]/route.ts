import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";

const ROOT_DIR = process.cwd();
const ALLOWED_BRANCHES = new Set(["DA", "EC"]);
const GITHUB_RAW_BASE =
  process.env.GITHUB_RAW_BASE ||
  "https://raw.githubusercontent.com/rimraf-adi/made-easy/main";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  const { path: segments } = await context.params;
  if (!segments || segments.length < 4) {
    return new NextResponse("Not found", { status: 404 });
  }

  const [branch, year] = segments;
  if (!ALLOWED_BRANCHES.has(branch) || (year !== "gate_2025" && year !== "gate_2026")) {
    return new NextResponse("Forbidden", { status: 403 });
  }

  if (process.env.VERCEL) {
    const encoded = segments.map((s) => encodeURIComponent(s)).join("/");
    return NextResponse.redirect(`${GITHUB_RAW_BASE}/${encoded}`, 302);
  }

  const resolved = path.resolve(/*turbopackIgnore: true*/ ROOT_DIR, ...segments);
  const branchRoot = path.resolve(/*turbopackIgnore: true*/ ROOT_DIR, branch);
  if (!resolved.startsWith(branchRoot + path.sep)) {
    return new NextResponse("Forbidden", { status: 403 });
  }

  if (
    !fs.existsSync(/*turbopackIgnore: true*/ resolved) ||
    !fs.statSync(/*turbopackIgnore: true*/ resolved).isFile()
  ) {
    const encoded = segments.map((s) => encodeURIComponent(s)).join("/");
    return NextResponse.redirect(`${GITHUB_RAW_BASE}/${encoded}`, 302);
  }

  const ext = path.extname(resolved).toLowerCase();
  const contentType =
    ext === ".png"
      ? "image/png"
      : ext === ".jpg" || ext === ".jpeg"
        ? "image/jpeg"
        : ext === ".svg"
          ? "image/svg+xml"
          : ext === ".webp"
            ? "image/webp"
            : "application/octet-stream";

  const buffer = fs.readFileSync(/*turbopackIgnore: true*/ resolved);
  return new NextResponse(buffer, {
    status: 200,
    headers: {
      "Content-Type": contentType,
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
