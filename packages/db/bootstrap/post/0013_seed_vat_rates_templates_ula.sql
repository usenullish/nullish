-- Adds ULA, the services provided abroad, to the vat_rates templates: a
-- non-taxable rate as CEX, but deducted on line 221 of the VAT declaration (box,
-- "chiffre" / "Ziffer") instead of 220.
INSERT INTO
  templates.vat_rates (
    code,
    type,
    payment_method,
    rate,
    declaration_box,
    start_on
  )
VALUES
  (
    'ULA',
    'non_taxable_turnover',
    NULL,
    0,
    '221',
    '2024-01-01'
  );
