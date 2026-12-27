import { buildSkillFile } from "../../lib/storeConnect.js";

export const dynamic = "force-static";

/** The guide an AI coding tool reads to connect a website to a store. The text is in lib/storeConnect.js. */
export function GET() {
  return new Response(buildSkillFile(), {
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Cache-Control": "public, max-age=300",
      "Access-Control-Allow-Origin": "*",
    },
  });
}
