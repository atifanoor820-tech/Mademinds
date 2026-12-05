-- Phase 15: merchant payment gateways (Stripe, Safepay, JazzCash, Easypaisa, PayFast)
-- Each store connects its own gateway with its own API keys (encrypted at rest).
-- A payment session is one attempt to collect an order's amount online.

CREATE TABLE IF NOT EXISTS store_payment_gateways (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  store_id uuid NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  provider text NOT NULL,                       -- stripe | safepay | jazzcash | easypaisa | payfast
  mode text NOT NULL DEFAULT 'test',            -- test | live
  display_name text NOT NULL DEFAULT '',
  credentials_encrypted text NOT NULL,
  credential_hints jsonb NOT NULL DEFAULT '{}'::jsonb,   -- masked values for the admin UI
  alert_email text NOT NULL DEFAULT '',
  is_active boolean NOT NULL DEFAULT true,
  position integer NOT NULL DEFAULT 100,
  last_payment_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS store_payment_gateways_store_provider_uniq ON store_payment_gateways (store_id, provider);
CREATE INDEX IF NOT EXISTS store_payment_gateways_workspace_idx ON store_payment_gateways (workspace_id);

CREATE TABLE IF NOT EXISTS payment_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  store_id uuid NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  order_id uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  gateway_id uuid REFERENCES store_payment_gateways(id) ON DELETE SET NULL,
  provider text NOT NULL,
  mode text NOT NULL DEFAULT 'test',
  amount_minor bigint NOT NULL,
  currency_code text NOT NULL,
  status text NOT NULL DEFAULT 'pending',       -- pending | paid | failed | cancelled
  provider_ref text,                            -- gateway's id (Stripe session, Safepay tracker, txn ref…)
  provider_payment_id text,                     -- gateway's final payment / transaction id
  action jsonb NOT NULL DEFAULT '{}'::jsonb,     -- how the browser starts the payment (redirect / form post)
  failure_reason text NOT NULL DEFAULT '',
  raw_result jsonb NOT NULL DEFAULT '{}'::jsonb,
  paid_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS payment_sessions_order_idx ON payment_sessions (order_id);
CREATE INDEX IF NOT EXISTS payment_sessions_store_idx ON payment_sessions (store_id, created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS payment_sessions_provider_ref_uniq ON payment_sessions (provider, provider_ref) WHERE provider_ref IS NOT NULL;

DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['store_payment_gateways', 'payment_sessions']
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
