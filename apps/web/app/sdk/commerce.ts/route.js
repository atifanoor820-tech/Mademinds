import { buildSdkSource } from "../../../lib/storeConnect.js";

export const dynamic = "force-static";

/** The API client that SKILL.md tells an AI coding tool to download. */
export function GET() {
  return new Response(`${buildSdkSource()}\n`, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
