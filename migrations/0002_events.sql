-- Individual offer clicks and link/code copies, so the /stats/ dashboard can show what was clicked and when.
-- Page views stay aggregate-only in `daily`. No IP addresses, user agents, cookies or identifiers are stored.
CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY,
  ts TEXT NOT NULL,
  event TEXT NOT NULL,
  slug TEXT NOT NULL,
  page TEXT NOT NULL,
  country TEXT NOT NULL DEFAULT '',
  device TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS events_ts ON events (ts);
CREATE INDEX IF NOT EXISTS events_slug_ts ON events (slug, ts);
