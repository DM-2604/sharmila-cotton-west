-- New bill settings. The company's real details (GSTIN, PAN, address, bank, phone numbers, terms) are
-- entered in Settings (website or app) and live only in the database, never in the code repository.

INSERT OR IGNORE INTO settings (key, value) VALUES
  ('bill_phones',   ''),          -- numbers printed on bills, comma separated (blank = main phone)
  ('bill_header',   ''),          -- line above "TAX INVOICE", e.g. || Jay Meldi Krupa ||
  ('signatory',     ''),          -- e.g. PROPRIETOR (blank = Authorized Signatory)
  ('bill_start_no', ''),          -- next invoice number in the year set by bill_start_fy
  ('bill_copies',   '1');
