-- A rate cannot be changed or deleted once a payslip of its batch uses it, e.g. EUR at 0.93 stays 0.93
-- for all the payslips in EUR of March.
CREATE OR REPLACE FUNCTION payroll.check_batch_exchange_rates_no_payslip () RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'DELETE' AND NOT core.organization_exists(OLD.organization_id) THEN
    RETURN OLD;
  END IF;

  IF payroll.batch_exchange_rate_is_used(OLD.batch_id, OLD.currency) THEN
    RAISE EXCEPTION 'The exchange rate of % cannot change once payslips of its batch use it', OLD.currency
      USING ERRCODE = 'R0001';
  END IF;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_batch_exchange_rates_no_payslip
BEFORE UPDATE OR DELETE ON payroll.batch_exchange_rates FOR EACH ROW
EXECUTE FUNCTION payroll.check_batch_exchange_rates_no_payslip ();
