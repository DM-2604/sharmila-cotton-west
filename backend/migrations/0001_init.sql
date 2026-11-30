-- Sharmila Cotton West — Cloudflare D1 schema (SQLite)
-- Apply: npx wrangler d1 migrations apply scw-db --remote

CREATE TABLE IF NOT EXISTS users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  name          TEXT NOT NULL,
  username      TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role          TEXT NOT NULL DEFAULT 'staff' CHECK (role IN ('admin','staff')),
  active        INTEGER NOT NULL DEFAULT 1,
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Key/value company profile & app settings (company_name, gstin, address, bank, bill_prefix ...)
CREATE TABLE IF NOT EXISTS settings (
  key   TEXT PRIMARY KEY,
  value TEXT
);

CREATE TABLE IF NOT EXISTS parties (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  name        TEXT NOT NULL,
  gstin       TEXT,
  address     TEXT,
  city        TEXT,
  state       TEXT,
  state_code  TEXT,
  pincode     TEXT,
  phone       TEXT,
  email       TEXT,
  created_at  TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at  TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_parties_name ON parties(name);

CREATE TABLE IF NOT EXISTS products (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  name            TEXT NOT NULL,
  slug            TEXT UNIQUE,
  category        TEXT,
  description     TEXT,
  hsn             TEXT,
  unit            TEXT NOT NULL DEFAULT 'KGS',
  rate            REAL NOT NULL DEFAULT 0,
  gst_rate        REAL NOT NULL DEFAULT 0,
  image_url       TEXT,
  show_on_website INTEGER NOT NULL DEFAULT 1,
  sort_order      INTEGER NOT NULL DEFAULT 0,
  created_at      TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at      TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_products_web ON products(show_on_website, sort_order);

-- type = 'product' (product photos) | 'memory' (events, team, factory memories)
CREATE TABLE IF NOT EXISTS gallery (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  type        TEXT NOT NULL DEFAULT 'memory' CHECK (type IN ('product','memory')),
  title       TEXT,
  caption     TEXT,
  album       TEXT,
  image_url   TEXT NOT NULL,
  product_id  INTEGER REFERENCES products(id) ON DELETE SET NULL,
  taken_on    TEXT,
  sort_order  INTEGER NOT NULL DEFAULT 0,
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_gallery_type ON gallery(type, sort_order);

CREATE TABLE IF NOT EXISTS bills (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  bill_no           TEXT NOT NULL UNIQUE,
  bill_date         TEXT NOT NULL,              -- YYYY-MM-DD
  client_ref        TEXT UNIQUE,                -- idempotency key from mobile app ("Send to Website")
  party_id          INTEGER REFERENCES parties(id) ON DELETE SET NULL,
  party_name        TEXT NOT NULL,
  party_gstin       TEXT,
  party_address     TEXT,
  party_city        TEXT,
  party_state       TEXT,
  party_state_code  TEXT,
  party_pincode     TEXT,
  party_phone       TEXT,
  ship_to           TEXT,
  ship_pincode      TEXT,
  ship_state_code   TEXT,
  vehicle_no        TEXT,
  transporter_name  TEXT,
  transporter_id    TEXT,
  transport_mode    TEXT DEFAULT '1',           -- 1 Road, 2 Rail, 3 Air, 4 Ship
  distance_km       INTEGER DEFAULT 0,
  lr_no             TEXT,
  lr_date           TEXT,
  is_igst           INTEGER NOT NULL DEFAULT 0,
  subtotal          REAL NOT NULL DEFAULT 0,
  discount          REAL NOT NULL DEFAULT 0,
  freight           REAL NOT NULL DEFAULT 0,
  taxable_value     REAL NOT NULL DEFAULT 0,
  cgst              REAL NOT NULL DEFAULT 0,
  sgst              REAL NOT NULL DEFAULT 0,
  igst              REAL NOT NULL DEFAULT 0,
  round_off         REAL NOT NULL DEFAULT 0,
  total             REAL NOT NULL DEFAULT 0,
  notes             TEXT,
  status            TEXT NOT NULL DEFAULT 'final' CHECK (status IN ('draft','final','cancelled')),
  payment_status    TEXT NOT NULL DEFAULT 'unpaid' CHECK (payment_status IN ('unpaid','partial','paid')),
  eway_bill_no      TEXT,
  eway_bill_date    TEXT,
  eway_valid_upto   TEXT,
  eway_status       TEXT NOT NULL DEFAULT 'none' CHECK (eway_status IN ('none','json_exported','generated','cancelled')),
  source            TEXT NOT NULL DEFAULT 'web' CHECK (source IN ('web','app')),
  created_by        INTEGER REFERENCES users(id),
  created_at        TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at        TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_bills_date   ON bills(bill_date);
CREATE INDEX IF NOT EXISTS idx_bills_party  ON bills(party_id);
CREATE INDEX IF NOT EXISTS idx_bills_status ON bills(status);

CREATE TABLE IF NOT EXISTS bill_items (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  bill_id      INTEGER NOT NULL REFERENCES bills(id) ON DELETE CASCADE,
  line_no      INTEGER NOT NULL,
  product_id   INTEGER REFERENCES products(id) ON DELETE SET NULL,
  description  TEXT NOT NULL,
  hsn          TEXT,
  bags         INTEGER DEFAULT 0,
  qty          REAL NOT NULL DEFAULT 0,
  unit         TEXT NOT NULL DEFAULT 'KGS',
  rate         REAL NOT NULL DEFAULT 0,
  amount       REAL NOT NULL DEFAULT 0,
  gst_rate     REAL NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_items_bill ON bill_items(bill_id);

CREATE TABLE IF NOT EXISTS inquiries (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  name        TEXT NOT NULL,
  phone       TEXT,
  email       TEXT,
  message     TEXT,
  handled     INTEGER NOT NULL DEFAULT 0,
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Defaults (placeholders — edit from the website Settings page)
INSERT OR IGNORE INTO settings (key, value) VALUES
  ('company_name',  'SHARMILA COTTON WEST'),
  ('tagline',       'Pure Cotton. Honest Trade.'),
  ('address',       'GIDC, Motipura, Himatnagar, Gujarat 383001'),
  ('city',          'Himatnagar'),
  ('state',         'Gujarat'),
  ('state_code',    '24'),
  ('pincode',       '383001'),
  ('gstin',         '[GSTIN – to be added]'),
  ('pan',           ''),
  ('phone',         '9726466743'),
  ('email',         ''),
  ('bank_name',     '[Bank – to be added]'),
  ('bank_account',  ''),
  ('bank_ifsc',     ''),
  ('bank_branch',   ''),
  ('bill_prefix',   'SCW'),
  ('terms',         '[Terms & conditions – to be confirmed by Sharmila Cotton West]'),
  ('maps_url',      'https://maps.app.goo.gl/kHfQeYAYcjxGpBJKA');
