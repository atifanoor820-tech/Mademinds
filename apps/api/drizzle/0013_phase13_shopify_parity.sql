-- Phase 13: Shopify parity pack
-- Product reviews, smart/manual collections, gift cards, automatic discounts,
-- blog + pages + URL redirects (SEO), draft orders, metafields, and
-- editable transactional email templates.

-- ---------------------------------------------------------------------------
-- 1. Product reviews & ratings
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS product_reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  store_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  customer_id UUID REFERENCES customers(id) ON DELETE SET NULL,
  order_id UUID REFERENCES orders(id) ON DELETE SET NULL,
  author_name TEXT NOT NULL DEFAULT '',
  author_email TEXT NOT NULL DEFAULT '',
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  title TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL DEFAULT '',
  media_urls JSONB NOT NULL DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'pending', -- pending | approved | rejected | spam
  is_verified_purchase BOOLEAN NOT NULL DEFAULT false,
  is_featured BOOLEAN NOT NULL DEFAULT false,
  merchant_reply TEXT NOT NULL DEFAULT '',
  replied_at TIMESTAMPTZ,
  helpful_count INTEGER NOT NULL DEFAULT 0,
  source TEXT NOT NULL DEFAULT 'storefront', -- storefront | admin | import
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS product_reviews_store_product_idx
  ON product_reviews (store_id, product_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS product_reviews_ws_status_idx
  ON product_reviews (workspace_id, store_id, status, created_at DESC);

-- ---------------------------------------------------------------------------
-- 2. Collections (manual + smart/automated)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS collections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  store_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  handle TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  image_url TEXT NOT NULL DEFAULT '',
  collection_type TEXT NOT NULL DEFAULT 'manual', -- manual | smart
  match_type TEXT NOT NULL DEFAULT 'all', -- all | any
  rules JSONB NOT NULL DEFAULT '[]'::jsonb,
  sort_order TEXT NOT NULL DEFAULT 'manual', -- manual | best_selling | newest | price_asc | price_desc | title_asc | title_desc
  status TEXT NOT NULL DEFAULT 'active', -- active | draft | archived
  seo_title TEXT NOT NULL DEFAULT '',
  seo_description TEXT NOT NULL DEFAULT '',
  position INTEGER NOT NULL DEFAULT 100,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS collections_store_handle_uniq ON collections (store_id, handle);
CREATE INDEX IF NOT EXISTS collections_ws_store_idx ON collections (workspace_id, store_id, status);

CREATE TABLE IF NOT EXISTS collection_products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  collection_id UUID NOT NULL REFERENCES collections(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  position INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS collection_products_uniq ON collection_products (collection_id, product_id);
CREATE INDEX IF NOT EXISTS collection_products_product_idx ON collection_products (product_id);

-- ---------------------------------------------------------------------------
-- 3. Gift cards
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS gift_cards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  store_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  last_four TEXT NOT NULL DEFAULT '',
  initial_value_minor BIGINT NOT NULL CHECK (initial_value_minor > 0),
  balance_minor BIGINT NOT NULL CHECK (balance_minor >= 0),
  currency_code TEXT NOT NULL DEFAULT 'USD',
  customer_id UUID REFERENCES customers(id) ON DELETE SET NULL,
  recipient_name TEXT NOT NULL DEFAULT '',
  recipient_email TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'active', -- active | disabled
  source TEXT NOT NULL DEFAULT 'manual', -- manual | purchase | refund
  source_order_id UUID REFERENCES orders(id) ON DELETE SET NULL,
  expires_at TIMESTAMPTZ,
  last_used_at TIMESTAMPTZ,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS gift_cards_store_code_uniq ON gift_cards (store_id, code);
CREATE INDEX IF NOT EXISTS gift_cards_ws_store_idx ON gift_cards (workspace_id, store_id, status);

CREATE TABLE IF NOT EXISTS gift_card_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  gift_card_id UUID NOT NULL REFERENCES gift_cards(id) ON DELETE CASCADE,
  order_id UUID REFERENCES orders(id) ON DELETE SET NULL,
  kind TEXT NOT NULL DEFAULT 'redeem', -- issue | redeem | adjust | refund
  amount_minor BIGINT NOT NULL DEFAULT 0,
  balance_after_minor BIGINT NOT NULL DEFAULT 0,
  note TEXT NOT NULL DEFAULT '',
  actor_id UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS gift_card_tx_card_idx ON gift_card_transactions (gift_card_id, created_at DESC);

ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS gift_card_applied_minor BIGINT NOT NULL DEFAULT 0;

-- ---------------------------------------------------------------------------
-- 4. Automatic discounts (no code needed)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS automatic_discounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  store_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  discount_kind TEXT NOT NULL DEFAULT 'percentage', -- percentage | fixed | buy_x_get_y | free_shipping
  value BIGINT NOT NULL DEFAULT 0, -- % (1..100) for percentage, minor units for fixed
  applies_to TEXT NOT NULL DEFAULT 'all', -- all | collections | products
  target_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  min_subtotal_minor BIGINT NOT NULL DEFAULT 0,
  min_quantity INTEGER NOT NULL DEFAULT 0,
  buy_quantity INTEGER NOT NULL DEFAULT 0,
  get_quantity INTEGER NOT NULL DEFAULT 0,
  get_discount_percent INTEGER NOT NULL DEFAULT 100,
  max_uses_per_order INTEGER,
  combines_with_coupons BOOLEAN NOT NULL DEFAULT true,
  is_active BOOLEAN NOT NULL DEFAULT true,
  starts_at TIMESTAMPTZ,
  ends_at TIMESTAMPTZ,
  used_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS automatic_discounts_store_idx ON automatic_discounts (store_id, is_active);

ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS automatic_discount_minor BIGINT NOT NULL DEFAULT 0;

-- ---------------------------------------------------------------------------
-- 5. Online-store content: blog posts, pages, URL redirects
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS blog_posts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  store_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  handle TEXT NOT NULL,
  excerpt TEXT NOT NULL DEFAULT '',
  body_html TEXT NOT NULL DEFAULT '',
  cover_image_url TEXT NOT NULL DEFAULT '',
  author_name TEXT NOT NULL DEFAULT '',
  tags JSONB NOT NULL DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'draft', -- draft | published
  published_at TIMESTAMPTZ,
  seo_title TEXT NOT NULL DEFAULT '',
  seo_description TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS blog_posts_store_handle_uniq ON blog_posts (store_id, handle);
CREATE INDEX IF NOT EXISTS blog_posts_store_status_idx ON blog_posts (store_id, status, published_at DESC);

CREATE TABLE IF NOT EXISTS store_pages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  store_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  handle TEXT NOT NULL,
  body_html TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'draft', -- draft | published
  seo_title TEXT NOT NULL DEFAULT '',
  seo_description TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS store_pages_store_handle_uniq ON store_pages (store_id, handle);

CREATE TABLE IF NOT EXISTS url_redirects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  store_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  from_path TEXT NOT NULL,
  to_path TEXT NOT NULL,
  status_code INTEGER NOT NULL DEFAULT 301 CHECK (status_code IN (301, 302)),
  hit_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS url_redirects_store_from_uniq ON url_redirects (store_id, from_path);

-- ---------------------------------------------------------------------------
-- 6. Draft orders / manual invoices
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS draft_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  store_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  draft_number TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open', -- open | invoice_sent | completed | cancelled
  customer_id UUID REFERENCES customers(id) ON DELETE SET NULL,
  customer_name TEXT NOT NULL DEFAULT '',
  customer_phone TEXT NOT NULL DEFAULT '',
  customer_email TEXT NOT NULL DEFAULT '',
  shipping_address JSONB NOT NULL DEFAULT '{}'::jsonb,
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  currency_code TEXT NOT NULL DEFAULT 'USD',
  subtotal_minor BIGINT NOT NULL DEFAULT 0,
  discount_type TEXT NOT NULL DEFAULT 'none', -- none | percentage | fixed
  discount_value BIGINT NOT NULL DEFAULT 0,
  discount_reason TEXT NOT NULL DEFAULT '',
  discount_minor BIGINT NOT NULL DEFAULT 0,
  shipping_minor BIGINT NOT NULL DEFAULT 0,
  tax_minor BIGINT NOT NULL DEFAULT 0,
  total_minor BIGINT NOT NULL DEFAULT 0,
  notes TEXT NOT NULL DEFAULT '',
  tags JSONB NOT NULL DEFAULT '[]'::jsonb,
  checkout_link_id UUID REFERENCES checkout_links(id) ON DELETE SET NULL,
  order_id UUID REFERENCES orders(id) ON DELETE SET NULL,
  invoice_sent_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS draft_orders_store_number_uniq ON draft_orders (store_id, draft_number);
CREATE INDEX IF NOT EXISTS draft_orders_ws_store_idx ON draft_orders (workspace_id, store_id, status, created_at DESC);

-- ---------------------------------------------------------------------------
-- 7. Metafields (custom fields) — definitions + values
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS metafield_definitions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  store_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  owner_type TEXT NOT NULL, -- product | variant | collection | customer | order
  namespace TEXT NOT NULL DEFAULT 'custom',
  key TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  value_type TEXT NOT NULL DEFAULT 'single_line_text',
  validations JSONB NOT NULL DEFAULT '{}'::jsonb,
  visible_in_storefront BOOLEAN NOT NULL DEFAULT false,
  pinned BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS metafield_definitions_uniq
  ON metafield_definitions (store_id, owner_type, namespace, key);

CREATE TABLE IF NOT EXISTS metafields (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  store_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  definition_id UUID REFERENCES metafield_definitions(id) ON DELETE CASCADE,
  owner_type TEXT NOT NULL,
  owner_id UUID NOT NULL,
  namespace TEXT NOT NULL DEFAULT 'custom',
  key TEXT NOT NULL,
  value_type TEXT NOT NULL DEFAULT 'single_line_text',
  value JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS metafields_owner_key_uniq
  ON metafields (store_id, owner_type, owner_id, namespace, key);
CREATE INDEX IF NOT EXISTS metafields_owner_idx ON metafields (owner_type, owner_id);

-- ---------------------------------------------------------------------------
-- 8. Editable transactional email templates
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS email_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  store_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  event_key TEXT NOT NULL,
  subject TEXT NOT NULL DEFAULT '',
  body_html TEXT NOT NULL DEFAULT '',
  is_enabled BOOLEAN NOT NULL DEFAULT true,
  sent_count INTEGER NOT NULL DEFAULT 0,
  last_sent_at TIMESTAMPTZ,
  updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS email_templates_store_event_uniq ON email_templates (store_id, event_key);

-- ---------------------------------------------------------------------------
-- Row-Level Security (same tenant isolation contract as every other table)
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'product_reviews', 'collections', 'collection_products', 'gift_cards',
    'gift_card_transactions', 'automatic_discounts', 'blog_posts', 'store_pages',
    'url_redirects', 'draft_orders', 'metafield_definitions', 'metafields',
    'email_templates'
  ]
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation_%s ON %I', t, t);
    EXECUTE format(
      'CREATE POLICY tenant_isolation_%s ON %I
         USING (app_is_platform_bypass() OR workspace_id = app_current_workspace_id())
         WITH CHECK (app_is_platform_bypass() OR workspace_id = app_current_workspace_id())',
      t, t
    );
  END LOOP;
END $$;
