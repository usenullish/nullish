-- The dates of a batch cannot change once it has payslips, which lie within them
-- (see check_payslips_batch).
CREATE OR REPLACE FUNCTION payroll.check_batches_dates () RETURNS TRIGGER AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM payroll.payslips WHERE batch_id = NEW.id) THEN
    RAISE EXCEPTION 'The dates of batch % cannot change once it has payslips', NEW.id
      USING ERRCODE = 'R0001';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_batch_dates
BEFORE UPDATE OF start_on,
end_on ON payroll.batches FOR EACH ROW WHEN (
  OLD.start_on IS DISTINCT FROM NEW.start_on
  OR OLD.end_on IS DISTINCT FROM NEW.end_on
)
EXECUTE FUNCTION payroll.check_batches_dates ();
