-- Phase 18: how far shoppers get on a store (visit, product, cart, checkout, order).
-- One row per visitor, day, step and product. visitor_key is a keyed hash that changes every day and per store,
-- so it cannot be traced back to a person or followed from one day to the next. Rows are deleted after 400 days.
CREATE TABLE IF NOT EXISTS storefront_visits (
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  store_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  day DATE NOT NULL,
  visitor_key TEXT NOT NULL,
  step TEXT NOT NULL CHECK (step IN ('visit', 'product', 'cart', 'checkout', 'order')),
  product_key TEXT NOT NULL DEFAULT '', -- product id, or '' for a step that is not about one product
  device TEXT NOT NULL DEFAULT 'desktop', -- mobile | desktop
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (store_id, day, visitor_key, step, product_key)
);
CREATE INDEX IF NOT EXISTS storefront_visits_created_idx ON storefront_visits (workspace_id, store_id, created_at);

ALTER TABLE public.storefront_visits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.storefront_visits FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation_storefront_visits ON public.storefront_visits;
CREATE POLICY tenant_isolation_storefront_visits ON public.storefront_visits
  USING (app_is_platform_bypass() OR workspace_id = app_current_workspace_id())
  WITH CHECK (app_is_platform_bypass() OR workspace_id = app_current_workspace_id());
