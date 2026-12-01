-- Same as trigger_seed_payment_method_vat_rates, but also copies the line of the
-- VAT declaration (box, "chiffre" / "Ziffer") from the templates.
CREATE OR REPLACE FUNCTION core.seed_payment_method_vat_rates () RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.payment_method = OLD.payment_method THEN
    RETURN NEW;
END IF;

  IF EXISTS (
    SELECT 1
    FROM core.vat_methods
    WHERE organization_id = NEW.organization_id
      AND id <> NEW.id
      AND payment_method = NEW.payment_method
  ) THEN
    RETURN NEW;
END IF;

INSERT INTO core.vat_rates (organization_id, code, type, rate, declaration_box, start_on, end_on)
SELECT NEW.organization_id, t.code, t.type, t.rate, t.declaration_box, t.start_on, t.end_on
FROM templates.vat_rates t
WHERE t.payment_method = NEW.payment_method
  AND NOT EXISTS (
    SELECT 1
    FROM core.vat_rates r
    WHERE r.organization_id = NEW.organization_id
      AND r.code = t.code
      AND r.start_on = t.start_on
  );

RETURN NEW;
END;
$$ LANGUAGE plpgsql;
