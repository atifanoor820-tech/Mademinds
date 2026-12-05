import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const API_INTERNAL_URL = (process.env.API_INTERNAL_URL || "http://127.0.0.1:4000").replace(/\/$/, "");
const STORAGE_ROOT = path.resolve(process.cwd(), ".brand-assets");
const MAX_BYTES = 4 * 1024 * 1024;

const MIME_TO_EXT = {
  "image/png": ".png",
  "image/jpeg": ".jpg",
  "image/jpg": ".jpg",
  "image/webp": ".webp",
  "image/avif": ".avif",
  "image/svg+xml": ".svg",
  "image/x-icon": ".ico",
  "image/vnd.microsoft.icon": ".ico",
};

function hasValidMagicBytes(buf, mime) {
  if (mime === "image/png") {
    return buf.length > 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  }
  if (mime === "image/jpeg" || mime === "image/jpg") {
    return buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (mime === "image/webp") {
    return buf.length > 12 && buf.subarray(0, 4).toString("ascii") === "RIFF" && buf.subarray(8, 12).toString("ascii") === "WEBP";
  }
  if (mime === "image/x-icon" || mime === "image/vnd.microsoft.icon") {
    return buf.length > 4 && buf[0] === 0x00 && buf[1] === 0x00 && (buf[2] === 0x01 || buf[2] === 0x02) && buf[3] === 0x00;
  }
  if (mime === "image/svg+xml") {
    const txt = buf.toString("utf8", 0, Math.min(buf.length, 512)).trim().toLowerCase();
    return txt.includes("<svg");
  }
  if (mime === "image/avif") {
    return buf.length >= 12 && buf.subarray(4, 8).toString("ascii") === "ftyp";
  }
  return false;
}

export async function POST(request) {
  try {
    const cookie = request.headers.get("cookie") || "";
    const authRes = await fetch(`${API_INTERNAL_URL}/api/v1/auth/me`, {
      method: "GET",
      headers: cookie ? { cookie } : {},
      cache: "no-store",
    });
    if (!authRes.ok) {
      return NextResponse.json({ success: false, error: "Authentication required." }, { status: 401 });
    }
    const authData = await authRes.json().catch(() => ({}));
    const workspaceId = String(authData?.activeWorkspace?.id || "").replace(/[^a-zA-Z0-9_-]/g, "");
    if (!authData?.authenticated || !workspaceId) {
      return NextResponse.json({ success: false, error: "Active workspace session required." }, { status: 401 });
    }

    const formData = await request.formData();
    const file = formData.get("file") || formData.get("files");
    if (!file || typeof file.arrayBuffer !== "function") {
      return NextResponse.json({ success: false, error: "Select an image file to upload." }, { status: 400 });
    }

    const mime = String(file.type || "").toLowerCase();
    const ext = MIME_TO_EXT[mime];
    if (!ext) {
      return NextResponse.json(
        { success: false, error: "Only PNG, JPG, WEBP, AVIF, SVG, or ICO files are supported." },
        { status: 400 },
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    if (buffer.length === 0 || buffer.length > MAX_BYTES) {
      return NextResponse.json({ success: false, error: "File must be under 4 MB." }, { status: 400 });
    }

    if (!hasValidMagicBytes(buffer, mime)) {
      return NextResponse.json({ success: false, error: "File content does not match the declared image type." }, { status: 400 });
    }

    const safeDir = path.join(STORAGE_ROOT, workspaceId);
    await mkdir(safeDir, { recursive: true });
    const filename = `${Date.now()}-${randomUUID()}${ext}`;
    await writeFile(path.join(safeDir, filename), buffer);

    const url = `/api/brand-assets/${encodeURIComponent(workspaceId)}/${encodeURIComponent(filename)}`;
    return NextResponse.json({ success: true, url, urls: [url] }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err?.message || "Unable to upload brand asset." },
      { status: 500 },
    );
  }
}
