CREATE TABLE IF NOT EXISTS dataset_assets (
  asset_id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  version TEXT NOT NULL,
  data_as_of TEXT NOT NULL,
  source_name TEXT NOT NULL,
  source_url TEXT NOT NULL,
  methodology_url TEXT NOT NULL,
  record_count INTEGER NOT NULL,
  usable_measurements INTEGER NOT NULL,
  state_count INTEGER NOT NULL,
  schema_version INTEGER NOT NULL,
  access_tier TEXT NOT NULL,
  status TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

INSERT OR IGNORE INTO dataset_assets (
  asset_id, title, version, data_as_of, source_name, source_url, methodology_url,
  record_count, usable_measurements, state_count, schema_version, access_tier, status, updated_at
) VALUES (
  'title-ii-pdf-backlog-national',
  'National Title II PDF Backlog Index',
  '1.0',
  '2026-11-26',
  'SignalFeed city website PDF measurements',
  'https://signalfeed.dev/title-ii-pdf-backlog-index.html',
  'https://signalfeed.dev/title-ii-pdf-backlog-index.html',
  657,
  303,
  42,
  1,
  'paid',
  'active',
  '2026-12-08'
);
