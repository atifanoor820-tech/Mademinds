-- Phase 17: plan limits, message automations, abandoned carts, tracking events, markets and languages,
-- wholesale price lists, bundles, COD advance, product Q&A, bulk gift cards, scheduled exports and offer tests.

-- Some updates below touch rows of every workspace.
SELECT set_config('app.platform_bypass', 'true', true);

-- ---------------------------------------------------------------------------
-- 1. Plans and billing
-- ---------------------------------------------------------------------------
-- Add-ons and exceptions on top of the plan; { "grandfathered": true } = no feature limits.
ALTER TABLE subscriptions ADD COLUMN IF NOT EXISTS plan_limits JSONB NOT NULL DEFAULT '{}'::jsonb;
-- Biggest plan whose one-time setup fee was already paid ('' = none).
ALTER TABLE subscriptions ADD COLUMN IF NOT EXISTS setup_paid_plan TEXT NOT NULL DEFAULT '';
-- Price region (PK, IN, AE, …) the workspace is billed in, fixed at its first invoice.
ALTER TABLE subscriptions ADD COLUMN IF NOT EXISTS billing_region TEXT NOT NULL DEFAULT '';
ALTER TABLE billing_invoices ADD COLUMN IF NOT EXISTS setup_minor BIGINT NOT NULL DEFAULT 0;
ALTER TABLE billing_invoices ADD COLUMN IF NOT EXISTS region TEXT NOT NULL DEFAULT '';
-- Workspaces that joined before these limits keep everything they have until they take a new plan.
UPDATE subscriptions SET plan_limits = '{"grandfathered": true}'::jsonb WHERE plan_limits = '{}'::jsonb;

-- ---------------------------------------------------------------------------
-- 2. Message automations
-- ---------------------------------------------------------------------------
-- Written by the trigger below when an order's delivery stage changes; picked up by the API's sweeper.
CREATE TABLE IF NOT EXISTS order_lifecycle_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  store_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  event TEXT NOT NULL, -- order_shipped | out_for_delivery | ndr_failed | order_delivered
  dedupe_key TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  processed_at TIMESTAMPTZ
);
CREATE UNIQUE INDEX IF NOT EXISTS order_lifecycle_events_dedupe_uniq ON order_lifecycle_events (order_id, dedupe_key);
CREATE INDEX IF NOT EXISTS order_lifecycle_events_open_idx ON order_lifecycle_events (created_at) WHERE processed_at IS NULL;

CREATE TABLE IF NOT EXISTS message_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  store_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  rule_id UUID NOT NULL REFERENCES crm_automation_rules(id) ON DELETE CASCADE,
  trigger_event TEXT NOT NULL,
  order_id UUID REFERENCES orders(id) ON DELETE CASCADE,
  abandoned_checkout_id UUID,
  dedupe_key TEXT NOT NULL,
  run_at TIMESTAMPTZ NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending', -- pending | sending | sent | skipped | failed
  attempts INTEGER NOT NULL DEFAULT 0,
  note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS message_jobs_rule_dedupe_uniq ON message_jobs (rule_id, dedupe_key);
CREATE INDEX IF NOT EXISTS message_jobs_due_idx ON message_jobs (run_at) WHERE status IN ('pending', 'sending');

-- People who asked not to get reminders from a store. contact = lower-case email or last 10 phone digits.
CREATE TABLE IF NOT EXISTS message_optouts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  store_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  contact TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS message_optouts_contact_uniq ON message_optouts (store_id, contact);

CREATE OR REPLACE FUNCTION app_delivery_stage(raw TEXT)
RETURNS TEXT LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE replace(replace(lower(coalesce(raw, '')), ' ', '_'), '-', '_')
    WHEN 'shipped' THEN 'order_shipped'
    WHEN 'dispatched' THEN 'order_shipped'
    WHEN 'picked_up' THEN 'order_shipped'
    WHEN 'in_transit' THEN 'order_shipped'
    WHEN 'out_for_delivery' THEN 'out_for_delivery'
    WHEN 'attempted' THEN 'ndr_failed'
    WHEN 'failed_delivery' THEN 'ndr_failed'
    WHEN 'delivery_failed' THEN 'ndr_failed'
    WHEN 'delivered' THEN 'order_delivered'
    WHEN 'completed' THEN 'order_delivered'
  END
$$;

-- Status changes are written from many places (dashboard, bulk actions, courier sync, webhooks, worker),
-- so the event is recorded here instead of in each of them.
CREATE OR REPLACE FUNCTION capture_order_lifecycle_event()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
  stage TEXT;
BEGIN
  IF NEW.courier_normalized_status IS DISTINCT FROM OLD.courier_normalized_status THEN
    stage := app_delivery_stage(NEW.courier_normalized_status);
  END IF;
  IF stage IS NULL AND NEW.order_status IS DISTINCT FROM OLD.order_status THEN
    stage := app_delivery_stage(NEW.order_status);
  END IF;
  IF stage IS NULL
     OR stage = app_delivery_stage(OLD.order_status)
     OR (stage <> 'ndr_failed' AND stage = app_delivery_stage(OLD.courier_normalized_status))
     OR NEW.placed_at < NOW() - INTERVAL '60 days' THEN
    RETURN NEW;
  END IF;
  IF EXISTS (
    SELECT 1 FROM crm_automation_rules r
     WHERE r.workspace_id = NEW.workspace_id
       AND r.trigger_event = stage
       AND r.is_active
       AND (r.store_id IS NULL OR r.store_id = NEW.store_id)
  ) THEN
    INSERT INTO order_lifecycle_events (workspace_id, store_id, order_id, event, dedupe_key)
    VALUES (NEW.workspace_id, NEW.store_id, NEW.id, stage,
            CASE WHEN stage = 'ndr_failed' THEN stage || ':' || to_char(NOW(), 'YYYY-MM-DD') ELSE stage END)
    ON CONFLICT (order_id, dedupe_key) DO NOTHING;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS orders_capture_lifecycle_event ON orders;
CREATE TRIGGER orders_capture_lifecycle_event
  AFTER UPDATE OF order_status, courier_normalized_status ON orders
  FOR EACH ROW EXECUTE FUNCTION capture_order_lifecycle_event();

-- ---------------------------------------------------------------------------
-- 3. Abandoned checkouts
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS abandoned_checkouts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  store_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  cart_token TEXT NOT NULL,      -- made by the shopper's browser, one per cart
  recovery_token TEXT NOT NULL,  -- used in the link we send
  customer_name TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL DEFAULT '',
  lang TEXT NOT NULL DEFAULT '',
  currency_code TEXT NOT NULL DEFAULT 'USD',
  subtotal_minor BIGINT NOT NULL DEFAULT 0,
  items JSONB NOT NULL DEFAULT '[]'::jsonb, -- [{ productId, variantId, title, quantity, unitPriceMinor, image }]
  status TEXT NOT NULL DEFAULT 'open',      -- open | converted | recovered | expired
  reminders_sent INTEGER NOT NULL DEFAULT 0,
  link_opened_at TIMESTAMPTZ,
  order_id UUID REFERENCES orders(id) ON DELETE SET NULL,
  converted_at TIMESTAMPTZ,
  last_activity_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS abandoned_checkouts_cart_uniq ON abandoned_checkouts (store_id, cart_token);
CREATE UNIQUE INDEX IF NOT EXISTS abandoned_checkouts_recovery_uniq ON abandoned_checkouts (recovery_token);
CREATE INDEX IF NOT EXISTS abandoned_checkouts_store_idx ON abandoned_checkouts (workspace_id, store_id, status, last_activity_at);
ALTER TABLE message_jobs DROP CONSTRAINT IF EXISTS message_jobs_abandoned_fk;
ALTER TABLE message_jobs ADD CONSTRAINT message_jobs_abandoned_fk
  FOREIGN KEY (abandoned_checkout_id) REFERENCES abandoned_checkouts(id) ON DELETE CASCADE;

-- ---------------------------------------------------------------------------
-- 4. Tracking events: how each platform answered, { meta: { ok, status, error }, tiktok: …, ga4: … }
-- ---------------------------------------------------------------------------
ALTER TABLE pixel_events ADD COLUMN IF NOT EXISTS deliveries JSONB NOT NULL DEFAULT '{}'::jsonb;
CREATE INDEX IF NOT EXISTS pixel_events_store_created_idx ON pixel_events (store_id, created_at);

-- ---------------------------------------------------------------------------
-- 5. Markets (currencies) and COD advance on orders
-- ---------------------------------------------------------------------------
-- Every amount on an order stays in the order's own currency. When that is not the store's currency,
-- these remember the rate used: 1 store currency = exchange_rate order currency.
ALTER TABLE orders ADD COLUMN IF NOT EXISTS base_currency_code TEXT NOT NULL DEFAULT '';
ALTER TABLE orders ADD COLUMN IF NOT EXISTS exchange_rate NUMERIC(18, 8) NOT NULL DEFAULT 1;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS market_id TEXT NOT NULL DEFAULT '';
-- Part of a COD order the customer has to pay before it ships (0 = none).
ALTER TABLE orders ADD COLUMN IF NOT EXISTS cod_advance_minor BIGINT NOT NULL DEFAULT 0;
ALTER TABLE payment_sessions ADD COLUMN IF NOT EXISTS purpose TEXT NOT NULL DEFAULT 'order'; -- order | cod_advance

-- ---------------------------------------------------------------------------
-- 6. Languages: merchant's own translations
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS store_translations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  store_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  lang TEXT NOT NULL,
  resource_type TEXT NOT NULL, -- product | category | collection | page | menu | ui
  resource_id TEXT NOT NULL,   -- the row's id, or 'ui' for storefront words
  fields JSONB NOT NULL DEFAULT '{}'::jsonb, -- { title: "…", description: "…" }
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS store_translations_uniq ON store_translations (store_id, lang, resource_type, resource_id);

-- ---------------------------------------------------------------------------
-- 7. Customer groups and price lists
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS customer_groups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  store_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS customer_groups_name_uniq ON customer_groups (store_id, lower(name));
ALTER TABLE customers ADD COLUMN IF NOT EXISTS group_id UUID REFERENCES customer_groups(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS customers_group_idx ON customers (group_id) WHERE group_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS price_lists (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  store_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  group_id UUID NOT NULL REFERENCES customer_groups(id) ON DELETE CASCADE,
  percent_off NUMERIC(5, 2) NOT NULL DEFAULT 0, -- for products without their own price in the list
  min_order_minor BIGINT NOT NULL DEFAULT 0,    -- list prices need a cart of at least this much
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS price_lists_store_idx ON price_lists (store_id, group_id, is_active);

CREATE TABLE IF NOT EXISTS price_list_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  price_list_id UUID NOT NULL REFERENCES price_lists(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  variant_id UUID REFERENCES product_variants(id) ON DELETE CASCADE, -- NULL = every variant
  min_quantity INTEGER NOT NULL DEFAULT 1,
  price_minor BIGINT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS price_list_items_uniq
  ON price_list_items (price_list_id, product_id, coalesce(variant_id, '00000000-0000-0000-0000-000000000000'::uuid), min_quantity);

-- ---------------------------------------------------------------------------
-- 8. Bundles, bundle builder and cart upsell
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS store_offers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  store_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  kind TEXT NOT NULL, -- bundle | mix_match | cart_upsell
  title TEXT NOT NULL,
  subtitle TEXT NOT NULL DEFAULT '',
  -- bundle:      { items: [{ productId, variantId?, quantity }] }
  -- mix_match:   { productIds, collectionId?, pick }  (choose any <pick> of these)
  -- cart_upsell: { offerProductIds, triggerProductIds? }  (empty trigger = every cart)
  config JSONB NOT NULL DEFAULT '{}'::jsonb,
  discount_kind TEXT NOT NULL DEFAULT 'percentage', -- percentage | fixed | fixed_price | none
  discount_value BIGINT NOT NULL DEFAULT 0,         -- 1..100, or minor units
  position INTEGER NOT NULL DEFAULT 100,
  is_active BOOLEAN NOT NULL DEFAULT true,
  starts_at TIMESTAMPTZ,
  ends_at TIMESTAMPTZ,
  used_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS store_offers_store_idx ON store_offers (store_id, is_active, position);

-- ---------------------------------------------------------------------------
-- 9. Product questions and gift card batches
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS product_questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  store_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  author_name TEXT NOT NULL DEFAULT '',
  author_email TEXT NOT NULL DEFAULT '',
  question TEXT NOT NULL,
  answer TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending', -- pending | published | hidden
  answered_at TIMESTAMPTZ,
  answered_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS product_questions_product_idx ON product_questions (store_id, product_id, status, created_at);

CREATE TABLE IF NOT EXISTS gift_card_batches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  store_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  card_count INTEGER NOT NULL DEFAULT 0,
  total_minor BIGINT NOT NULL DEFAULT 0,
  currency_code TEXT NOT NULL,
  emailed_count INTEGER NOT NULL DEFAULT 0,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS gift_card_batches_store_idx ON gift_card_batches (workspace_id, store_id, created_at);
ALTER TABLE gift_cards ADD COLUMN IF NOT EXISTS batch_id UUID REFERENCES gift_card_batches(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS gift_cards_batch_idx ON gift_cards (batch_id) WHERE batch_id IS NOT NULL;

-- ---------------------------------------------------------------------------
-- 10. Scheduled report exports
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS report_schedules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  store_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  report TEXT NOT NULL,            -- orders | sales_by_day | products | customers | abandoned_checkouts | inventory
  frequency TEXT NOT NULL,         -- daily | weekly | monthly
  day_of_week INTEGER NOT NULL DEFAULT 1,  -- 0 = Sunday
  day_of_month INTEGER NOT NULL DEFAULT 1, -- 1..28
  hour INTEGER NOT NULL DEFAULT 8,
  time_zone TEXT NOT NULL DEFAULT 'UTC',
  recipients JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT true,
  next_run_at TIMESTAMPTZ NOT NULL,
  last_run_at TIMESTAMPTZ,
  last_error TEXT NOT NULL DEFAULT '',
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS report_schedules_due_idx ON report_schedules (next_run_at) WHERE is_active;

CREATE TABLE IF NOT EXISTS report_exports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  store_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  schedule_id UUID REFERENCES report_schedules(id) ON DELETE SET NULL,
  report TEXT NOT NULL,
  file_name TEXT NOT NULL,
  period_from TIMESTAMPTZ,
  period_to TIMESTAMPTZ,
  row_count INTEGER NOT NULL DEFAULT 0,
  content TEXT NOT NULL,
  token_hash TEXT NOT NULL,          -- of the token in the emailed download link
  token_expires_at TIMESTAMPTZ NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,   -- the file is deleted after this
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS report_exports_store_idx ON report_exports (workspace_id, store_id, created_at);
CREATE UNIQUE INDEX IF NOT EXISTS report_exports_token_uniq ON report_exports (token_hash);

-- ---------------------------------------------------------------------------
-- 11. Offer A/B tests
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS offer_experiments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  store_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft', -- draft | running | finished
  -- [{ key, name, weight, offerType: none|automatic|offer, offerId, message }]
  variants JSONB NOT NULL DEFAULT '[]'::jsonb,
  winner_key TEXT NOT NULL DEFAULT '',
  started_at TIMESTAMPTZ,
  finished_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS offer_experiments_running_uniq ON offer_experiments (store_id) WHERE status = 'running';

CREATE TABLE IF NOT EXISTS offer_experiment_visitors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  experiment_id UUID NOT NULL REFERENCES offer_experiments(id) ON DELETE CASCADE,
  visitor_id TEXT NOT NULL,
  variant_key TEXT NOT NULL,
  orders_count INTEGER NOT NULL DEFAULT 0,
  revenue_minor BIGINT NOT NULL DEFAULT 0, -- in the store's currency
  discount_minor BIGINT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS offer_experiment_visitors_uniq ON offer_experiment_visitors (experiment_id, visitor_id);

-- ---------------------------------------------------------------------------
-- Tenant isolation + updated_at
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'order_lifecycle_events', 'message_jobs', 'message_optouts', 'abandoned_checkouts', 'store_translations',
    'customer_groups', 'price_lists', 'price_list_items', 'store_offers', 'product_questions', 'gift_card_batches',
    'report_schedules', 'report_exports', 'offer_experiments', 'offer_experiment_visitors'
  ] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', tbl);
    EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY', tbl);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation_%I ON public.%I', tbl, tbl);
    EXECUTE format(
      'CREATE POLICY tenant_isolation_%I ON public.%I USING (app_is_platform_bypass() OR workspace_id = app_current_workspace_id()) WITH CHECK (app_is_platform_bypass() OR workspace_id = app_current_workspace_id())',
      tbl, tbl);
  END LOOP;
  FOREACH tbl IN ARRAY ARRAY[
    'message_jobs', 'abandoned_checkouts', 'store_translations', 'customer_groups', 'price_lists', 'store_offers',
    'product_questions', 'report_schedules', 'offer_experiments'
  ] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS %I_touch_updated_at ON public.%I', tbl, tbl);
    EXECUTE format('CREATE TRIGGER %I_touch_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION touch_updated_at()', tbl, tbl);
  END LOOP;
END $$;
