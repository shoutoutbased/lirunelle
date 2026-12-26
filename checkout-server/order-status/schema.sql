-- DRAFT ONLY: private durable database; do not execute against production.
PRAGMA foreign_keys = ON;
CREATE TABLE orders (
  id INTEGER PRIMARY KEY,
  public_number TEXT NOT NULL UNIQUE,
  stripe_session_id TEXT NOT NULL UNIQUE,
  stripe_payment_intent_id TEXT UNIQUE,
  paid_at_ms INTEGER NOT NULL,
  amount_cents INTEGER NOT NULL CHECK(amount_cents >= 0),
  currency TEXT NOT NULL CHECK(currency = 'usd'),
  email_hmac TEXT NOT NULL,
  payment_state TEXT NOT NULL DEFAULT 'paid' CHECK(payment_state IN ('paid','hold','refunded','canceled')),
  arrival_start TEXT NOT NULL,
  arrival_end TEXT NOT NULL,
  CHECK(arrival_start <= arrival_end)
);
CREATE TABLE stripe_events (
  event_id TEXT PRIMARY KEY,
  event_type TEXT NOT NULL,
  session_id TEXT,
  received_at_ms INTEGER NOT NULL
);
CREATE TABLE pieces (
  order_id INTEGER NOT NULL REFERENCES orders(id),
  line_no INTEGER NOT NULL CHECK(line_no > 0),
  qty INTEGER NOT NULL CHECK(qty > 0),
  PRIMARY KEY(order_id,line_no)
);
CREATE TABLE fulfillment_orders (
  id INTEGER PRIMARY KEY,
  order_id INTEGER NOT NULL REFERENCES orders(id),
  supplier_ref TEXT NOT NULL UNIQUE,
  submitted_at_ms INTEGER NOT NULL,
  UNIQUE(id,order_id)
);
CREATE TABLE fulfillment_pieces (
  fulfillment_id INTEGER NOT NULL,
  order_id INTEGER NOT NULL,
  line_no INTEGER NOT NULL,
  qty INTEGER NOT NULL CHECK(qty > 0),
  PRIMARY KEY(fulfillment_id,line_no),
  FOREIGN KEY(fulfillment_id,order_id) REFERENCES fulfillment_orders(id,order_id),
  FOREIGN KEY(order_id,line_no) REFERENCES pieces(order_id,line_no)
);
-- A fulfillment order can have multiple parcels. Quantity coverage and status
-- changes also require an atomic server-side check against ordered quantities.
CREATE TABLE shipments (
  id INTEGER PRIMARY KEY,
  fulfillment_id INTEGER NOT NULL REFERENCES fulfillment_orders(id),
  carrier TEXT NOT NULL CHECK(carrier IN ('usps','ups','fedex','dhl')),
  tracking_number TEXT NOT NULL,
  confirmed_shipped_at_ms INTEGER NOT NULL,
  UNIQUE(fulfillment_id,carrier,tracking_number),
  UNIQUE(id,fulfillment_id)
);
CREATE TABLE shipment_pieces (
  shipment_id INTEGER NOT NULL,
  fulfillment_id INTEGER NOT NULL,
  line_no INTEGER NOT NULL,
  qty INTEGER NOT NULL CHECK(qty > 0),
  PRIMARY KEY(shipment_id,line_no),
  FOREIGN KEY(shipment_id,fulfillment_id) REFERENCES shipments(id,fulfillment_id),
  FOREIGN KEY(fulfillment_id,line_no) REFERENCES fulfillment_pieces(fulfillment_id,line_no)
);
CREATE TABLE status_events (
  id INTEGER PRIMARY KEY,
  order_id INTEGER NOT NULL REFERENCES orders(id),
  fulfillment_id INTEGER,
  shipment_id INTEGER,
  stage TEXT NOT NULL CHECK(stage IN ('submitted','in_production','shipped','delivered','hold','canceled','refunded')),
  source TEXT NOT NULL CHECK(source IN ('owner_manual','supplier_confirmed','carrier_confirmed','stripe_verified')),
  actor_subject TEXT NOT NULL,
  occurred_at_ms INTEGER NOT NULL,
  recorded_at_ms INTEGER NOT NULL,
  evidence_ref TEXT,
  CHECK(occurred_at_ms <= recorded_at_ms),
  FOREIGN KEY(fulfillment_id,order_id) REFERENCES fulfillment_orders(id,order_id),
  FOREIGN KEY(shipment_id,fulfillment_id) REFERENCES shipments(id,fulfillment_id),
  CHECK(shipment_id IS NULL OR fulfillment_id IS NOT NULL)
);
CREATE TABLE status_tokens (
  token_hash TEXT PRIMARY KEY,
  order_id INTEGER NOT NULL REFERENCES orders(id),
  expires_at_ms INTEGER NOT NULL,
  consumed_at_ms INTEGER,
  revoked_at_ms INTEGER
);
CREATE TABLE customer_status_sessions (
  session_hash TEXT PRIMARY KEY,
  order_id INTEGER NOT NULL REFERENCES orders(id),
  expires_at_ms INTEGER NOT NULL,
  revoked_at_ms INTEGER
);
CREATE TABLE transactional_outbox (
  message_id TEXT PRIMARY KEY,
  order_id INTEGER NOT NULL REFERENCES orders(id),
  purpose TEXT NOT NULL,
  created_at_ms INTEGER NOT NULL,
  sent_at_ms INTEGER,
  -- Unique idempotency key for payment confirmation; reissued magic links use a fresh key.
  dedupe_key TEXT NOT NULL UNIQUE
);
CREATE INDEX order_lookup ON orders(public_number,email_hmac);
CREATE INDEX status_event_order ON status_events(order_id,occurred_at_ms);
CREATE INDEX order_tokens ON status_tokens(order_id,expires_at_ms);
