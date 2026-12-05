import { NextResponse } from "next/server";
import { readFile } from "node:fs/promises";
import path from "node:path";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const STORAGE_ROOT = path.resolve(process.cwd(), ".brand-assets");

const EXT_TO_MIME = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
};

export async function GET(_request, context) {
  try {
    const params = await context.params;
    const workspaceId = String(params?.workspaceId || "");
    const filename = String(params?.filename || "");

    if (!/^[a-zA-Z0-9_-]{4,64}$/.test(workspaceId) || !/^[a-zA-Z0-9._-]{4,120}$/.test(filename) || filename.includes("..")) {
      return new NextResponse("Not found", { status: 404 });
    }

    const ext = path.extname(filename).toLowerCase();
    const contentType = EXT_TO_MIME[ext];
    if (!contentType) {
      return new NextResponse("Not found", { status: 404 });
    }

    const filePath = path.resolve(STORAGE_ROOT, workspaceId, filename);
    if (!filePath.startsWith(STORAGE_ROOT)) {
      return new NextResponse("Forbidden", { status: 403 });
    }

    const bytes = await readFile(filePath);
    return new NextResponse(bytes, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new NextResponse("Not found", { status: 404 });
  }
}
