import { storeFile } from "../../../../lib/storeSeo.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request, { params }) {
  const { slug } = await params;
  return storeFile(slug, "sitemap.xml");
}
