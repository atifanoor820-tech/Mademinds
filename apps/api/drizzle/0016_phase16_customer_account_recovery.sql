-- Phase 16: storefront customer accounts — password reset + email verification.
-- Tokens are stored only as SHA-256 hashes, are single-use and short-lived.

ALTER TABLE customer_accounts ADD COLUMN IF NOT EXISTS email_verified_at timestamptz;

CREATE TABLE IF NOT EXISTS customer_account_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  store_id uuid NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  account_id uuid NOT NULL REFERENCES customer_accounts(id) ON DELETE CASCADE,
  purpose text NOT NULL,                 -- password_reset | verify_email
  token_hash text NOT NULL,
  expires_at timestamptz NOT NULL,
  used_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS customer_account_tokens_hash_uniq ON customer_account_tokens (token_hash);
CREATE INDEX IF NOT EXISTS customer_account_tokens_account_idx ON customer_account_tokens (account_id, purpose);

DO $$
BEGIN
  EXECUTE 'ALTER TABLE customer_account_tokens ENABLE ROW LEVEL SECURITY';
  EXECUTE 'ALTER TABLE customer_account_tokens FORCE ROW LEVEL SECURITY';
  EXECUTE 'DROP POLICY IF EXISTS tenant_isolation_customer_account_tokens ON customer_account_tokens';
  EXECUTE 'CREATE POLICY tenant_isolation_customer_account_tokens ON customer_account_tokens
             USING (app_is_platform_bypass() OR workspace_id = app_current_workspace_id())
             WITH CHECK (app_is_platform_bypass() OR workspace_id = app_current_workspace_id())';
END $$;
