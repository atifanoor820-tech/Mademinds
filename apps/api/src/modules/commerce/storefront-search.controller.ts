import { Controller, Get, Param, Query } from "@nestjs/common";
import { and, eq } from "drizzle-orm";
import { PublicRoute } from "../../common/decorators/permissions.decorator";
import { DatabaseService } from "../../db";
import { inventoryLevels, productReviews, products, productVariants } from "../../db/schema";
import { resolvePublicStoreByKey } from "../storefront/storefront.controller";
import { productPrice, searchProducts, SearchableProduct } from "./commerce-engine";
import { computeCollectionMembership, loadSoldCounts, productTags } from "./commerce-data";

const list = (v: unknown) =>
  String(v || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 20);

const minor = (v: unknown) => {
  if (v === undefined || v === null || v === "") return undefined;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : undefined;
};

@Controller("api/v1")
export class StorefrontSearchController {
  constructor(private readonly dbService: DatabaseService) {}

  /**
   * GET /public/store/:key/search?q=lawn&sizes=S,M&colors=Red&minPrice=1000&maxPrice=5000
   *   &brands=&tags=&category=&collection=&inStock=1&onSale=1&sort=price_asc&page=1&pageSize=24
   * Prices are in major units. Returns matching products plus facet counts for filter UIs.
   */
  @Get("public/store/:storeKey/search")
  @PublicRoute()
  async search(@Param("storeKey") storeKey: string, @Query() q: Record<string, string>) {
    const { store, workspace } = await resolvePublicStoreByKey(this.dbService, storeKey);
    return this.dbService.withTenant(
      workspace.id,
      async (tx) => {
        const [prods, vars, levels, ratings] = await Promise.all([
          tx.select().from(products).where(and(eq(products.storeId, store.id), eq(products.status, "active"))),
          tx.select().from(productVariants).where(and(eq(productVariants.storeId, store.id), eq(productVariants.isActive, true))),
          tx.select().from(inventoryLevels).where(eq(inventoryLevels.storeId, store.id)),
          tx
            .select({ productId: productReviews.productId, rating: productReviews.rating })
            .from(productReviews)
            .where(and(eq(productReviews.storeId, store.id), eq(productReviews.status, "approved"))),
        ]);
        const stock = new Map<string, number>();
        for (const l of levels) stock.set(l.variantId, (stock.get(l.variantId) || 0) + Math.max(0, Number(l.onHand) - Number(l.reserved)));
        const varsBy = new Map<string, any[]>();
        for (const v of vars) varsBy.set(v.productId, [...(varsBy.get(v.productId) || []), v]);
        const ratingAgg = new Map<string, { sum: number; n: number }>();
        for (const r of ratings) {
          const a = ratingAgg.get(r.productId) || { sum: 0, n: 0 };
          a.sum += r.rating;
          a.n += 1;
          ratingAgg.set(r.productId, a);
        }
        const membership = q.collection ? await computeCollectionMembership(tx, store.id) : new Map<string, string[]>();
        const sold = q.sort === "best_selling" ? await loadSoldCounts(tx, workspace.id, prods.map((p) => p.id)) : new Map<string, number>();

        const searchable: Array<SearchableProduct & { mediaUrls: string[] }> = prods.map((p) => {
          const r = ratingAgg.get(p.id);
          return {
            id: p.id,
            title: p.title,
            slug: p.slug,
            description: p.description,
            brand: p.brand,
            tags: productTags(p),
            categoryId: p.primaryCategoryId,
            productType: p.productType,
            basePriceMinor: Number(p.basePriceMinor || 0),
            compareAtMinor: p.compareAtMinor ? Number(p.compareAtMinor) : null,
            createdAt: p.createdAt,
            isBestseller: p.isBestseller,
            soldCount: sold.get(p.id) || 0,
            collectionIds: membership.get(p.id) || [],
            ratingAverage: r ? r.sum / r.n : 0,
            mediaUrls: (p.mediaUrls || []) as string[],
            variants: (varsBy.get(p.id) || []).map((v) => ({
              options: (v.options || {}) as Record<string, string>,
              priceMinor: Number(v.priceMinor || 0),
              availableStock: stock.get(v.id) || 0,
            })),
          };
        });

        const res = searchProducts(searchable, {
          q: String(q.q || "").slice(0, 120),
          categoryId: q.category || undefined,
          collectionId: q.collection || undefined,
          sizes: list(q.sizes),
          colors: list(q.colors),
          brands: list(q.brands),
          tags: list(q.tags),
          minPriceMinor: minor(q.minPrice),
          maxPriceMinor: minor(q.maxPrice),
          inStockOnly: q.inStock === "1" || q.inStock === "true",
          onSale: q.onSale === "1" || q.onSale === "true",
          sort: q.sort,
          page: Number(q.page) || 1,
          pageSize: Number(q.pageSize) || 24,
        });

        return {
          success: true,
          query: q.q || "",
          total: res.total,
          page: res.page,
          pageSize: res.pageSize,
          totalPages: res.totalPages,
          facets: res.facets,
          products: res.products.map((p) => {
            const r = ratingAgg.get(p.id);
            const sp = p as SearchableProduct & { mediaUrls: string[] };
            return {
              id: p.id,
              title: p.title,
              slug: p.slug,
              brand: p.brand,
              priceMinor: productPrice(p),
              compareAtMinor: p.compareAtMinor,
              imageUrl: sp.mediaUrls[0] || null,
              inStock: p.variants.some((v) => v.availableStock > 0),
              rating: r ? { average: Math.round((r.sum / r.n) * 10) / 10, count: r.n } : null,
            };
          }),
        };
      },
      store.id,
    );
  }

  /** Lightweight type-ahead: top 8 titles. */
  @Get("public/store/:storeKey/search/suggest")
  @PublicRoute()
  async suggest(@Param("storeKey") storeKey: string, @Query("q") q = "") {
    const term = q.trim().toLowerCase().slice(0, 60);
    if (term.length < 2) return { success: true, suggestions: [] };
    const { store, workspace } = await resolvePublicStoreByKey(this.dbService, storeKey);
    const rows = await this.dbService.withTenant(
      workspace.id,
      (tx) =>
        tx
          .select({ id: products.id, title: products.title, slug: products.slug, mediaUrls: products.mediaUrls })
          .from(products)
          .where(and(eq(products.storeId, store.id), eq(products.status, "active"))),
      store.id,
    );
    const hits = rows
      .map((r) => ({ r, i: r.title.toLowerCase().indexOf(term) }))
      .filter((x) => x.i >= 0)
      .sort((a, b) => a.i - b.i || a.r.title.length - b.r.title.length)
      .slice(0, 8)
      .map(({ r }) => ({ id: r.id, title: r.title, slug: r.slug, imageUrl: ((r.mediaUrls || []) as string[])[0] || null }));
    return { success: true, suggestions: hits };
  }
}
