-- Each non-taxable VAT rate now states on which line of the VAT declaration
-- (box, "chiffre" / "Ziffer") its turnover is deducted, e.g. 220 or 221.
--
-- Existing rates get 220, the line on which they were declared until now.
UPDATE core.vat_rates
SET
  declaration_box = '220'
WHERE
  type = 'non_taxable_turnover'
  AND declaration_box IS NULL;

UPDATE templates.vat_rates
SET
  declaration_box = '220'
WHERE
  type = 'non_taxable_turnover'
  AND declaration_box IS NULL;
