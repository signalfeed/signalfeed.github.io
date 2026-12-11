CREATE TABLE IF NOT EXISTS sizing_intake (
  order_reference TEXT PRIMARY KEY,
  stripe_session_id TEXT NOT NULL UNIQUE,
  city_slug TEXT NOT NULL,
  city TEXT NOT NULL,
  amount_cents INTEGER NOT NULL,
  currency TEXT NOT NULL,
  mode TEXT NOT NULL,
  status TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_sizing_intake_city ON sizing_intake(city_slug, created_at);
