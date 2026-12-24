-- Phase 19: wishlists, back-in-stock alerts, email campaigns and the theme marketplace.

SELECT set_config('app.platform_bypass', 'true', true);

-- ---------------------------------------------------------------------------
-- 1. Wishlist
-- ---------------------------------------------------------------------------
-- owner_key: 'a:<account id>' for a signed-in shopper, 'v:<keyed hash of the browser id>' for a guest.
CREATE TABLE IF NOT EXISTS wishlist_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  store_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  owner_key TEXT NOT NULL,
  account_id UUID REFERENCES customer_accounts(id) ON DELETE CASCADE, -- NULL = guest
  product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS wishlist_items_owner_uniq ON wishlist_items (store_id, owner_key, product_id);
CREATE INDEX IF NOT EXISTS wishlist_items_product_idx ON wishlist_items (store_id, product_id);

-- ---------------------------------------------------------------------------
-- 2. Back-in-stock alerts
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS stock_alerts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  store_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  variant_id UUID NOT NULL REFERENCES product_variants(id) ON DELETE CASCADE,
  channel TEXT NOT NULL DEFAULT 'email', -- email | sms | whatsapp
  contact TEXT NOT NULL,                 -- lower-case email, or the phone number as typed
  contact_key TEXT NOT NULL,             -- lower-case email or last 10 digits
  status TEXT NOT NULL DEFAULT 'waiting', -- waiting | sending | sent | failed
  attempts INTEGER NOT NULL DEFAULT 0,
  note TEXT NOT NULL DEFAULT '',
  next_try_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  notified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
-- One open request per person and variant; after the message went out they can ask again.
CREATE UNIQUE INDEX IF NOT EXISTS stock_alerts_open_uniq ON stock_alerts (store_id, variant_id, contact_key) WHERE status IN ('waiting', 'sending');
CREATE INDEX IF NOT EXISTS stock_alerts_waiting_idx ON stock_alerts (variant_id, next_try_at) WHERE status = 'waiting';
CREATE INDEX IF NOT EXISTS stock_alerts_store_idx ON stock_alerts (workspace_id, store_id, created_at DESC);

-- ---------------------------------------------------------------------------
-- 3. Email campaigns
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS email_campaigns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  store_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  subject TEXT NOT NULL DEFAULT '',
  preheader TEXT NOT NULL DEFAULT '',
  blocks JSONB NOT NULL DEFAULT '[]'::jsonb,
  audience TEXT NOT NULL DEFAULT 'subscribers', -- subscribers | customers | repeat | vip | lapsed | wishlist
  only_subscribers BOOLEAN NOT NULL DEFAULT true,
  status TEXT NOT NULL DEFAULT 'draft', -- draft | scheduled | sending | sent | cancelled
  scheduled_at TIMESTAMPTZ,
  started_at TIMESTAMPTZ,
  sent_at TIMESTAMPTZ,
  html TEXT NOT NULL DEFAULT '',                -- rendered when sending starts, with {{tokens}} per reader
  links JSONB NOT NULL DEFAULT '[]'::jsonb,     -- addresses behind the counted links, by position
  note TEXT NOT NULL DEFAULT '',
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS email_campaigns_store_idx ON email_campaigns (workspace_id, store_id, created_at DESC);
CREATE INDEX IF NOT EXISTS email_campaigns_due_idx ON email_campaigns (scheduled_at) WHERE status IN ('scheduled', 'sending');

CREATE TABLE IF NOT EXISTS email_campaign_recipients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  store_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  campaign_id UUID NOT NULL REFERENCES email_campaigns(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  name TEXT NOT NULL DEFAULT '',
  token TEXT NOT NULL,                    -- in the links of this reader's email
  status TEXT NOT NULL DEFAULT 'pending', -- pending | queued | sent | failed | skipped
  note TEXT NOT NULL DEFAULT '',
  queued_at TIMESTAMPTZ,
  sent_at TIMESTAMPTZ,                    -- set by the worker once the mail server took it
  opened_at TIMESTAMPTZ,
  clicked_at TIMESTAMPTZ,
  unsubscribed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS email_campaign_recipients_uniq ON email_campaign_recipients (campaign_id, email);
CREATE UNIQUE INDEX IF NOT EXISTS email_campaign_recipients_token_uniq ON email_campaign_recipients (token);
CREATE INDEX IF NOT EXISTS email_campaign_recipients_pending_idx ON email_campaign_recipients (campaign_id) WHERE status IN ('pending', 'queued');
CREATE INDEX IF NOT EXISTS email_campaign_recipients_month_idx ON email_campaign_recipients (workspace_id, created_at);

-- A shopper can subscribe to each store of a workspace, not only to the first one.
DROP INDEX IF EXISTS newsletter_ws_email_uniq;
CREATE UNIQUE INDEX IF NOT EXISTS newsletter_store_email_uniq
  ON newsletter_subscribers (workspace_id, coalesce(store_id, '00000000-0000-0000-0000-000000000000'::uuid), email);

-- ---------------------------------------------------------------------------
-- 4. Theme marketplace
-- ---------------------------------------------------------------------------
-- A theme a merchant shares with everyone. Shown to others only when status = 'approved'.
CREATE TABLE IF NOT EXISTS marketplace_themes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  store_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  author_name TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'fashion',
  cover_url TEXT NOT NULL DEFAULT '',
  values JSONB NOT NULL DEFAULT '{}'::jsonb, -- cleaned copy of the theme, without the shop's own data
  status TEXT NOT NULL DEFAULT 'pending',    -- pending | approved | rejected | withdrawn
  review_note TEXT NOT NULL DEFAULT '',
  reviewed_at TIMESTAMPTZ,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS marketplace_themes_status_idx ON marketplace_themes (status, created_at DESC);
CREATE INDEX IF NOT EXISTS marketplace_themes_ws_idx ON marketplace_themes (workspace_id, created_at DESC);

-- One row per workspace and theme, so using a theme twice counts once. theme_key also names MadeMinds' own themes.
CREATE TABLE IF NOT EXISTS marketplace_installs (
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  theme_key TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (theme_key, workspace_id)
);

-- ---------------------------------------------------------------------------
-- Tenant isolation + updated_at
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'wishlist_items', 'stock_alerts', 'email_campaigns', 'email_campaign_recipients', 'marketplace_themes', 'marketplace_installs'
  ] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', tbl);
    EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY', tbl);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation_%I ON public.%I', tbl, tbl);
    EXECUTE format(
      'CREATE POLICY tenant_isolation_%I ON public.%I USING (app_is_platform_bypass() OR workspace_id = app_current_workspace_id()) WITH CHECK (app_is_platform_bypass() OR workspace_id = app_current_workspace_id())',
      tbl, tbl);
  END LOOP;
  FOREACH tbl IN ARRAY ARRAY['stock_alerts', 'email_campaigns', 'marketplace_themes'] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS %I_touch_updated_at ON public.%I', tbl, tbl);
    EXECUTE format('CREATE TRIGGER %I_touch_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION touch_updated_at()', tbl, tbl);
  END LOOP;
END $$;
