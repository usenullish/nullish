-- The default VAT rate of the billing settings must belong to the same organization.
CREATE OR REPLACE FUNCTION core.check_billing_settings_vat_rate () RETURNS TRIGGER AS $$
BEGIN
  IF NEW.vat_rate_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM core.vat_rates
    WHERE id = NEW.vat_rate_id
      AND organization_id = NEW.organization_id
  ) THEN
    RAISE EXCEPTION 'VAT rate % does not belong to the organization of billing settings %',
      NEW.vat_rate_id, NEW.id
      USING ERRCODE = 'R0001';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_billing_settings_vat_rate
BEFORE INSERT OR UPDATE OF vat_rate_id ON core.billing_settings FOR EACH ROW
EXECUTE FUNCTION core.check_billing_settings_vat_rate ();
