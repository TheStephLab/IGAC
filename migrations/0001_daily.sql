-- One row per day × event × offer × page × traffic source × country × device class.
-- Aggregate counters only: no IP addresses, user agents or identifiers are stored.
CREATE TABLE IF NOT EXISTS daily (
  day TEXT NOT NULL,
  event TEXT NOT NULL,
  slug TEXT NOT NULL DEFAULT '',
  page TEXT NOT NULL DEFAULT '',
  ref TEXT NOT NULL DEFAULT '',
  country TEXT NOT NULL DEFAULT '',
  device TEXT NOT NULL DEFAULT '',
  n INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, event, slug, page, ref, country, device)
) WITHOUT ROWID;
