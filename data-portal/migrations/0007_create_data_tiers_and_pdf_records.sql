-- Three paid access tiers over the same city index, plus the sampled PDF rows.
-- The tier rows hold the exact live Stripe objects. Scope is chosen at checkout
-- and stored on the entitlement; the underlying city and PDF rows stay single-copy.

ALTER TABLE purchase_entitlements ADD COLUMN tier_id TEXT;
ALTER TABLE purchase_entitlements ADD COLUMN scope_type TEXT NOT NULL DEFAULT 'national';
ALTER TABLE purchase_entitlements ADD COLUMN scope_value TEXT;

UPDATE purchase_entitlements
SET tier_id = 'national', scope_type = 'national'
WHERE tier_id IS NULL;

CREATE TABLE IF NOT EXISTS data_tiers (
  tier_id TEXT PRIMARY KEY,
  asset_id TEXT NOT NULL,
  name TEXT NOT NULL,
  scope_type TEXT NOT NULL CHECK (scope_type IN ('city', 'state', 'national')),
  stripe_payment_link_id TEXT NOT NULL UNIQUE,
  stripe_product_id TEXT NOT NULL,
  stripe_price_id TEXT NOT NULL,
  price_cents INTEGER NOT NULL,
  active INTEGER NOT NULL DEFAULT 1,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (asset_id) REFERENCES dataset_assets(asset_id)
);

INSERT OR REPLACE INTO data_tiers (
  tier_id, asset_id, name, scope_type, stripe_payment_link_id,
  stripe_product_id, stripe_price_id, price_cents, active, updated_at
) VALUES
  ('city', 'title-ii-pdf-backlog-national', 'City Pack', 'city',
   'plink_1UlKoxFBxz2CHWOCvruCie2x', 'prod_VmueSkfN1y7WyC',
   'price_1UlKolFBxz2CHWOCgLbNSLDz', 1900, 1, '2026-12-11'),
  ('state', 'title-ii-pdf-backlog-national', 'State Pack', 'state',
   'plink_1UlKoxFBxz2CHWOCqFV4nukx', 'prod_VmuexWd06cXVD3',
   'price_1UlKonFBxz2CHWOC3gnH5Y6W', 4900, 1, '2026-12-11'),
  ('national', 'title-ii-pdf-backlog-national', 'National Pack', 'national',
   'plink_1UlKoxFBxz2CHWOCFY31BIGa', 'prod_VmueWLRRxUeTsJ',
   'price_1UlKolFBxz2CHWOCU83bNOCk', 19900, 1, '2026-12-11');

UPDATE dataset_assets
SET stripe_payment_link_id = 'plink_1UlKoxFBxz2CHWOCFY31BIGa',
    stripe_product_id = 'prod_VmueWLRRxUeTsJ',
    stripe_price_id = 'price_1UlKolFBxz2CHWOCU83bNOCk',
    price_cents = 19900
WHERE asset_id = 'title-ii-pdf-backlog-national';

CREATE TABLE IF NOT EXISTS pdf_records (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  asset_id TEXT NOT NULL,
  city TEXT NOT NULL,
  state TEXT NOT NULL,
  url TEXT NOT NULL,
  found_on TEXT,
  final_url TEXT,
  pages INTEGER,
  tagged INTEGER,
  document_language TEXT,
  title TEXT,
  pdf_modified TEXT,
  text_extractable INTEGER,
  scanned INTEGER,
  bytes INTEGER,
  verapdf_compliant INTEGER,
  verapdf_failed_checks INTEGER,
  verapdf_failed_rules TEXT,
  measured_on TEXT,
  FOREIGN KEY (asset_id) REFERENCES dataset_assets(asset_id)
);

CREATE INDEX IF NOT EXISTS idx_pdf_records_asset_scope
  ON pdf_records(asset_id, state, city);
