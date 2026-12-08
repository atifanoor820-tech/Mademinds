import { Suspense } from "react";
import { StorefrontProductView } from "../../../../../components/storefront/StorefrontCatalogViews";
import { getRealProductImages } from "../../../../../lib/brandHelpers";
import { getProduct, getSeo, pageMetadata, productJsonLd, scriptJson } from "../../../../../lib/storeSeo";

const load = (slug, handle) => Promise.all([getSeo(slug), getProduct(slug, handle)]);

export async function generateMetadata({ params }) {
  const { slug, handle } = await params;
  const [seo, item] = await load(slug, handle);
  return pageMetadata(
    seo,
    item && { title: item.seoTitle || item.title, description: item.seoDescription || item.description, image: getRealProductImages(item)[0] },
    { path: `/products/${encodeURIComponent(item?.slug)}` },
  );
}

/** Price, stock and stars for Google. Streamed in, so the shopper's page does not wait for it. */
async function ProductData({ slug, handle }) {
  const data = productJsonLd(...(await load(slug, handle)));
  return data && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: scriptJson(data) }} />;
}

export default async function StorefrontProductPage({ params }) {
  const { slug, handle } = await params;
  return (
    <>
      <Suspense fallback={null}>
        <ProductData slug={slug} handle={handle} />
      </Suspense>
      <StorefrontProductView slug={slug} handle={handle} />
    </>
  );
}
