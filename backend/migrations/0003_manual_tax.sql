-- Allow staff to override the automatically calculated CGST / SGST / IGST amounts on a bill
ALTER TABLE bills ADD COLUMN tax_manual INTEGER NOT NULL DEFAULT 0;
