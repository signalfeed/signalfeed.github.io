CREATE TABLE IF NOT EXISTS purchase_entitlements (
  stripe_session_id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  asset_id TEXT NOT NULL,
  purchased_at TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',
  FOREIGN KEY (asset_id) REFERENCES dataset_assets(asset_id)
);

CREATE INDEX IF NOT EXISTS idx_entitlements_user_asset_status ON purchase_entitlements(user_id, asset_id, status, purchased_at);

CREATE TABLE IF NOT EXISTS processed_stripe_events (
  event_id TEXT PRIMARY KEY,
  event_type TEXT NOT NULL,
  processed_at TEXT NOT NULL
);
