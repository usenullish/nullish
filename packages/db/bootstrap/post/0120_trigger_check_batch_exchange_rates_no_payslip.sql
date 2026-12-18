-- The payslips of a batch are calculated with its exchange rates. So a rate cannot be changed or
-- deleted once the batch has payslips, e.g. EUR at 0.93 stays 0.93 for the whole batch of March. A
-- rate can still be added, for a currency new to the batch.
CREATE OR REPLACE FUNCTION payroll.check_batch_exchange_rates_no_payslip () RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'DELETE' AND NOT core.organization_exists(OLD.organization_id) THEN
    RETURN OLD;
  END IF;

  -- The batch is joined because its rates are also deleted with it, when it no longer exists
  IF EXISTS (
    SELECT 1
    FROM payroll.payslips p
    JOIN payroll.batches b ON b.id = p.batch_id
    WHERE b.id = OLD.batch_id
  ) THEN
    RAISE EXCEPTION 'The exchange rate % cannot change once its batch has payslips', OLD.id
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
