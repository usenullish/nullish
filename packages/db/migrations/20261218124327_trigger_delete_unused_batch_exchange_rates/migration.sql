-- The exchange rates of a batch are deleted with the last payslip using them, e.g. EUR with the last
-- payslip in EUR, even if the batch still has payslips in CHF. So that starting over, e.g. after a
-- typo in the rate, asks for it again instead of reusing the previous one.
CREATE OR REPLACE FUNCTION payroll.delete_unused_batch_exchange_rates () RETURNS TRIGGER AS $$
BEGIN
  DELETE FROM payroll.batch_exchange_rates
  WHERE batch_id = OLD.batch_id
    AND NOT payroll.batch_exchange_rate_is_used(batch_id, currency);

  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER delete_unused_batch_exchange_rates
AFTER DELETE ON payroll.payslips FOR EACH ROW
EXECUTE FUNCTION payroll.delete_unused_batch_exchange_rates ();
