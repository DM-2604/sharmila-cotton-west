-- Bilingual (English + Gujarati) names for customers, products and bills
ALTER TABLE parties    ADD COLUMN name_gu TEXT;
ALTER TABLE products   ADD COLUMN name_gu TEXT;
ALTER TABLE bills      ADD COLUMN party_name_gu TEXT;
ALTER TABLE bill_items ADD COLUMN description_gu TEXT;
CREATE INDEX IF NOT EXISTS idx_parties_name_gu  ON parties(name_gu);
CREATE INDEX IF NOT EXISTS idx_products_name_gu ON products(name_gu);
-- How names print on the bill: 'both' (Gujarati + English), 'gu', or 'en'
INSERT OR IGNORE INTO settings (key, value) VALUES ('bill_language', 'both'), ('company_name_gu', 'શર્મિલા કોટન વેસ્ટ');
-- Word pairs learned from names staff have saved (English word -> Gujarati word).
-- Every correction a user makes teaches the system, so future suggestions use the business's own spellings.
CREATE TABLE IF NOT EXISTS translit_words (
  en         TEXT PRIMARY KEY,          -- lower-case English word
  gu         TEXT NOT NULL,
  uses       INTEGER NOT NULL DEFAULT 1,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_translit_gu ON translit_words(gu);
