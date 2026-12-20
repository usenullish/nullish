-- The status of a batch only moves forward: draft -> issued -> paid. A batch is issued once all its
-- payslips are issued, and paid once all its payslips are paid.
CREATE OR REPLACE FUNCTION payroll.check_batches_status () RETURNS TRIGGER AS $$
BEGIN
  IF NOT (
    (OLD.status = 'draft' AND NEW.status = 'issued') OR
    (OLD.status = 'issued' AND NEW.status = 'paid')
  ) THEN
    RAISE EXCEPTION 'Invalid batch status transition: % -> %', OLD.status, NEW.status
      USING ERRCODE = 'R0001';
  END IF;

  IF NEW.status = 'issued' AND EXISTS (
    SELECT 1 FROM payroll.payslips WHERE batch_id = NEW.id AND status = 'draft'
  ) THEN
    RAISE EXCEPTION 'Batch % cannot be issued while it has draft payslips', NEW.id
      USING ERRCODE = 'R0001';
  END IF;

  IF NEW.status = 'paid' AND EXISTS (
    SELECT 1 FROM payroll.payslips WHERE batch_id = NEW.id AND status <> 'paid'
  ) THEN
    RAISE EXCEPTION 'Batch % cannot be paid while it has unpaid payslips', NEW.id
      USING ERRCODE = 'R0001';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_batch_status
BEFORE UPDATE OF status ON payroll.batches FOR EACH ROW WHEN (OLD.status IS DISTINCT FROM NEW.status)
EXECUTE FUNCTION payroll.check_batches_status ();
