-- All the payslips of a batch in the same currency have the same exchange rate, the one of their
-- batch, e.g. EUR at 0.93 for every payslip in EUR of March. The base currency has no rate in the
-- batch, its rate is always 1 (check_payslips_base_currency_rate).
CREATE OR REPLACE FUNCTION payroll.check_payslips_same_exchange_rate_as_batch () RETURNS TRIGGER AS $$
BEGIN
  IF NEW.currency = (SELECT base_currency FROM core.accounting_settings WHERE organization_id = NEW.organization_id) THEN
    RETURN NEW;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM payroll.batch_exchange_rates
    WHERE batch_id = NEW.batch_id
      AND currency = NEW.currency
      AND exchange_rate = NEW.exchange_rate
  ) THEN
    RAISE EXCEPTION 'The exchange rate of payslip % must be the one of its batch for %', NEW.id, NEW.currency
      USING ERRCODE = 'R0001';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_payslips_same_exchange_rate_as_batch
BEFORE INSERT OR UPDATE OF batch_id,
currency,
exchange_rate ON payroll.payslips FOR EACH ROW
EXECUTE FUNCTION payroll.check_payslips_same_exchange_rate_as_batch ();
