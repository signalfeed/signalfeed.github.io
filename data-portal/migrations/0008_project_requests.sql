-- A quote is accepted only after its complete payload and notification outbox
-- state are stored together. No existing payment or data tables are changed.
CREATE TABLE IF NOT EXISTS project_requests (
  request_id TEXT PRIMARY KEY,
  payload_sha256 TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  brief_text TEXT NOT NULL,
  received_at TEXT NOT NULL,
  notification_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (notification_status IN ('pending', 'sending', 'accepted')),
  notification_attempts INTEGER NOT NULL DEFAULT 0,
  notification_next_attempt_at INTEGER NOT NULL,
  notification_lease_until INTEGER NOT NULL DEFAULT 0,
  notification_last_error TEXT,
  notification_accepted_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_project_requests_notification_due
  ON project_requests (notification_next_attempt_at, notification_lease_until)
  WHERE notification_status != 'accepted';

-- Short-lived abuse counters contain a hash of a windowed client identifier,
-- never the raw IP address. Receipt retries do not consume this allowance.
CREATE TABLE IF NOT EXISTS project_request_rate_limits (
  rate_key TEXT PRIMARY KEY,
  request_count INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_project_request_rate_limits_expiry
  ON project_request_rate_limits (expires_at);

-- Native forms cannot create a UUID when JavaScript is unavailable. Keep one
-- server-generated reference per identical complete brief for 30 minutes so
-- double-clicks, an uncertain response and Back/Resubmit stay idempotent.
CREATE TABLE IF NOT EXISTS project_native_request_ids (
  fingerprint TEXT PRIMARY KEY,
  request_id TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_project_native_request_ids_expiry
  ON project_native_request_ids (expires_at);
