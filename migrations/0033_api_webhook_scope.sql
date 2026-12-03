ALTER TABLE api_webhooks ADD COLUMN last_scan_at TEXT;
CREATE INDEX IF NOT EXISTS api_webhooks_scan ON api_webhooks(enabled,last_scan_at);
