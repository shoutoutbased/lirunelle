-- Draft migration. Apply only to a new private, dedicated D1 database after review.
CREATE TABLE IF NOT EXISTS order_mail (
  mail_key TEXT PRIMARY KEY NOT NULL,
  public_reference TEXT NOT NULL UNIQUE,
  encrypted_session TEXT NOT NULL,
  encrypted_payload TEXT,
  state TEXT NOT NULL CHECK(state IN ('pending','sending','accepted','review')),
  created_ms INTEGER NOT NULL,
  first_attempt_ms INTEGER,
  last_attempt_ms INTEGER,
  next_attempt_ms INTEGER NOT NULL,
  lease_until_ms INTEGER,
  lease_token TEXT,
  attempts INTEGER NOT NULL DEFAULT 0,
  provider_id TEXT
);
CREATE INDEX IF NOT EXISTS order_mail_ready ON order_mail(state,next_attempt_ms,lease_until_ms);
