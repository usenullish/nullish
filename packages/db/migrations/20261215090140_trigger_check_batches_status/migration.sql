-- A batch only goes from open to closed, never back, and only once none of its payslips is a draft
-- anymore: its payslips may be issued over several transactions, the batch is closed after the last.
CREATE OR REPLACE FUNCTION payroll.check_batches_status () RETURNS TRIGGER AS $$
BEGIN
  IF OLD.status = 'closed' THEN
    RAISE EXCEPTION 'Batch % is closed and cannot open again', NEW.id
      USING ERRCODE = 'R0001';
  END IF;

  IF EXISTS (SELECT 1 FROM payroll.payslips WHERE batch_id = NEW.id AND status = 'draft') THEN
    RAISE EXCEPTION 'Batch % cannot be closed while it has draft payslips', NEW.id
      USING ERRCODE = 'R0001';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_batch_status
BEFORE UPDATE OF status ON payroll.batches FOR EACH ROW WHEN (OLD.status IS DISTINCT FROM NEW.status)
EXECUTE FUNCTION payroll.check_batches_status ();
