-- PayZeus database schema (PostgreSQL 14+)
-- All money is stored in MINOR units (paisa for PKR, cents for USD) as BIGINT.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS users (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  phone           VARCHAR(20) UNIQUE NOT NULL,
  full_name       VARCHAR(120) NOT NULL,
  email           VARCHAR(160),
  pin_hash        TEXT NOT NULL,
  role            VARCHAR(10) NOT NULL DEFAULT 'user' CHECK (role IN ('user','admin')),
  account_type    VARCHAR(10) NOT NULL DEFAULT 'personal' CHECK (account_type IN ('personal','business')),
  business_name   VARCHAR(160),
  business_category VARCHAR(80),
  kyc_status      VARCHAR(12) NOT NULL DEFAULT 'none' CHECK (kyc_status IN ('none','submitted','verified','rejected')),
  cnic            VARCHAR(15),
  cnic_front      TEXT,
  cnic_back       TEXT,
  selfie          TEXT,
  kyc_note        TEXT,
  is_overseas     BOOLEAN NOT NULL DEFAULT FALSE,
  frozen          BOOLEAN NOT NULL DEFAULT FALSE,
  failed_pin      INT NOT NULL DEFAULT 0,
  locked_until    TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS otps (
  phone       VARCHAR(20) PRIMARY KEY,
  code_hash   TEXT NOT NULL,
  attempts    INT NOT NULL DEFAULT 0,
  expires_at  TIMESTAMPTZ NOT NULL
);

-- Wallet accounts. user_id NULL => system account (settlement, fees, billers...)
CREATE TABLE IF NOT EXISTS accounts (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID REFERENCES users(id) ON DELETE CASCADE,
  code          VARCHAR(40) UNIQUE,             -- for system accounts e.g. SETTLEMENT_PKR
  currency      CHAR(3) NOT NULL CHECK (currency IN ('PKR','USD')),
  iban          VARCHAR(34) UNIQUE,
  balance       BIGINT NOT NULL DEFAULT 0,
  allow_negative BOOLEAN NOT NULL DEFAULT FALSE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, currency)
);

-- Business-level view of a money movement (what the user sees in history)
CREATE TABLE IF NOT EXISTS transactions (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  group_id      UUID NOT NULL,                  -- links to ledger_entries
  type          VARCHAR(20) NOT NULL,           -- p2p_in, p2p_out, bank_out, bank_in, bill, topup, card, fx, remittance_in, load, refund
  direction     VARCHAR(3) NOT NULL CHECK (direction IN ('in','out')),
  status        VARCHAR(10) NOT NULL DEFAULT 'completed',
  amount        BIGINT NOT NULL,
  currency      CHAR(3) NOT NULL,
  fee           BIGINT NOT NULL DEFAULT 0,
  title         VARCHAR(160) NOT NULL,
  subtitle      VARCHAR(200),
  reference     VARCHAR(30) NOT NULL,
  meta          JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_txn_user_time ON transactions(user_id, created_at DESC);

-- Double-entry ledger. For each group_id and currency, SUM(amount) = 0.
CREATE TABLE IF NOT EXISTS ledger_entries (
  id          BIGSERIAL PRIMARY KEY,
  group_id    UUID NOT NULL,
  account_id  UUID NOT NULL REFERENCES accounts(id),
  amount      BIGINT NOT NULL,
  currency    CHAR(3) NOT NULL,
  memo        VARCHAR(120),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_ledger_group ON ledger_entries(group_id);
CREATE INDEX IF NOT EXISTS idx_ledger_account ON ledger_entries(account_id);

CREATE TABLE IF NOT EXISTS money_requests (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  requester_id  UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  payer_id      UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  amount        BIGINT NOT NULL CHECK (amount > 0),
  note          VARCHAR(140),
  status        VARCHAR(10) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','paid','declined','cancelled')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS cards (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind            VARCHAR(10) NOT NULL CHECK (kind IN ('virtual','physical')),
  network         VARCHAR(12) NOT NULL DEFAULT 'Mastercard',
  pan_enc         TEXT NOT NULL,
  cvv_enc         TEXT NOT NULL,
  last4           CHAR(4) NOT NULL,
  expiry          CHAR(5) NOT NULL,
  name_on_card    VARCHAR(60) NOT NULL,
  status          VARCHAR(12) NOT NULL DEFAULT 'active' CHECK (status IN ('ordered','shipped','active','frozen','blocked')),
  online_enabled  BOOLEAN NOT NULL DEFAULT TRUE,
  intl_enabled    BOOLEAN NOT NULL DEFAULT TRUE,
  atm_enabled     BOOLEAN NOT NULL DEFAULT TRUE,
  contactless_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  daily_limit     BIGINT NOT NULL DEFAULT 10000000,   -- PKR 100,000
  pin_hash        TEXT,
  delivery_address TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS beneficiaries (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind        VARCHAR(10) NOT NULL CHECK (kind IN ('wallet','bank')),
  name        VARCHAR(120) NOT NULL,
  phone       VARCHAR(20),
  bank_code   VARCHAR(20),
  iban        VARCHAR(34),
  nickname    VARCHAR(60),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS notifications (
  id          BIGSERIAL PRIMARY KEY,
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title       VARCHAR(140) NOT NULL,
  body        VARCHAR(300),
  read        BOOLEAN NOT NULL DEFAULT FALSE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS settings (
  key    VARCHAR(40) PRIMARY KEY,
  value  JSONB NOT NULL
);

CREATE TABLE IF NOT EXISTS audit_log (
  id         BIGSERIAL PRIMARY KEY,
  actor_id   UUID,
  action     VARCHAR(60) NOT NULL,
  target     VARCHAR(80),
  details    JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
