-- A non-taxable VAT rate must state on which line of the VAT declaration (box,
-- "chiffre" / "Ziffer") its turnover is deducted: 220, 221, 225, 230 or 280. The
-- line of the other rates follows from their type, so their box must be empty.
--
-- ⚠️ This rule must run after seed_vat_rates_declaration_box, which sets the line
-- of the existing rates.
ALTER TABLE core.vat_rates
ADD CONSTRAINT vat_rates_declaration_box CHECK (
  (
    type = 'non_taxable_turnover'
    AND declaration_box IS NOT NULL
  )
  OR (
    type != 'non_taxable_turnover'
    AND declaration_box IS NULL
  )
);

ALTER TABLE templates.vat_rates
ADD CONSTRAINT vat_rates_templates_declaration_box CHECK (
  (
    type = 'non_taxable_turnover'
    AND declaration_box IS NOT NULL
  )
  OR (
    type != 'non_taxable_turnover'
    AND declaration_box IS NULL
  )
);
