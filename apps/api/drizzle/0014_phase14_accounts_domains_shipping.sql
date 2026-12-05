-- Phase 14: storefront customer accounts, custom-domain routing, shipping zones & rates.

-- ---------------------------------------------------------------------------
-- 1. Storefront customer accounts (one login per store, linked to the CRM customer)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS customer_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  store_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  customer_id UUID REFERENCES customers(id) ON DELETE SET NULL,
  email TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  full_name TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  -- [{ id, label, fullName, phone, line1, line2, city, postalCode, countryCode, isDefault }]
  addresses JSONB NOT NULL DEFAULT '[]'::jsonb,
  marketing_opt_in BOOLEAN NOT NULL DEFAULT false,
  status TEXT NOT NULL DEFAULT 'active', -- active | disabled
  last_login_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS customer_accounts_store_email_uniq ON customer_accounts (store_id, lower(email));
CREATE INDEX IF NOT EXISTS customer_accounts_customer_idx ON customer_accounts (customer_id);

CREATE TABLE IF NOT EXISTS customer_account_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  store_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  account_id UUID NOT NULL REFERENCES customer_accounts(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL,
  user_agent TEXT NOT NULL DEFAULT '',
  expires_at TIMESTAMPTZ NOT NULL,
  last_used_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS customer_account_sessions_token_uniq ON customer_account_sessions (token_hash);
CREATE INDEX IF NOT EXISTS customer_account_sessions_account_idx ON customer_account_sessions (account_id, expires_at);

-- ---------------------------------------------------------------------------
-- 2. Shipping zones & rates
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS shipping_zones (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  store_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  -- ISO country codes; empty = every country ("Rest of world")
  countries JSONB NOT NULL DEFAULT '[]'::jsonb,
  -- City names (matched case-insensitively); empty = every city in the countries
  cities JSONB NOT NULL DEFAULT '[]'::jsonb,
  -- [{ id, name, type: flat|weight|subtotal, minValue, maxValue, priceMinor, freeAboveMinor, etaLabel, codAvailable }]
  rates JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT true,
  position INTEGER NOT NULL DEFAULT 100,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS shipping_zones_store_idx ON shipping_zones (workspace_id, store_id, is_active, position);

-- Orders remember which rate the customer picked.
ALTER TABLE orders ADD COLUMN IF NOT EXISTS shipping_rate_name TEXT NOT NULL DEFAULT '';

-- ---------------------------------------------------------------------------
-- 3. Custom domains: one store per domain
-- ---------------------------------------------------------------------------
-- Clear duplicate domains (keep the oldest store) so the unique index can be built.
UPDATE stores s
   SET domain = NULL
 WHERE domain IS NOT NULL
   AND EXISTS (
     SELECT 1 FROM stores o
      WHERE o.domain IS NOT NULL
        AND lower(o.domain) = lower(s.domain)
        AND (o.created_at, o.id) < (s.created_at, s.id)
   );
CREATE UNIQUE INDEX IF NOT EXISTS stores_domain_uniq ON stores (lower(domain)) WHERE domain IS NOT NULL AND domain <> '';

-- ---------------------------------------------------------------------------
-- Row-Level Security (same tenant isolation contract as every other table)
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['customer_accounts', 'customer_account_sessions', 'shipping_zones']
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
