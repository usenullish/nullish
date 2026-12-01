-- Same as trigger_seed_common_vat_rates, but also copies the line of the VAT
-- declaration (box, "chiffre" / "Ziffer") from the templates.
CREATE OR REPLACE FUNCTION core.seed_common_vat_rates () RETURNS TRIGGER AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM core.vat_rates WHERE organization_id = NEW.organization_id) THEN
    RETURN NEW;
END IF;

INSERT INTO core.vat_rates (organization_id, code, type, rate, declaration_box, start_on, end_on)
SELECT NEW.organization_id, t.code, t.type, t.rate, t.declaration_box, t.start_on, t.end_on
FROM templates.vat_rates t
WHERE t.payment_method IS NULL;

RETURN NEW;
END;
$$ LANGUAGE plpgsql;
