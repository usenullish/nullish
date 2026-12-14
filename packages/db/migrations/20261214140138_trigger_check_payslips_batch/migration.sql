-- A payslip belongs to a batch of its organization, and its dates lie within the dates of the batch,
-- e.g. a payslip from 15 to 31 March in the batch of March for an employee who started on the 15th.
CREATE OR REPLACE FUNCTION payroll.check_payslips_batch () RETURNS TRIGGER AS $$
DECLARE
  batch_organization_id uuid;
  batch_start_on date;
  batch_end_on date;
BEGIN
  SELECT organization_id, start_on, end_on
  INTO batch_organization_id, batch_start_on, batch_end_on
  FROM payroll.batches
  WHERE id = NEW.batch_id;

  IF batch_organization_id IS DISTINCT FROM NEW.organization_id THEN
    RAISE EXCEPTION 'organization_id must match the parent payroll.batches (row %)', NEW.id;
  END IF;

  IF NEW.start_on < batch_start_on OR NEW.end_on > batch_end_on THEN
    RAISE EXCEPTION 'The dates of payslip % must lie within the dates of its batch', NEW.id
      USING ERRCODE = 'R0001';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_payslip_batch
BEFORE INSERT OR UPDATE OF batch_id,
organization_id,
start_on,
end_on ON payroll.payslips FOR EACH ROW
EXECUTE FUNCTION payroll.check_payslips_batch ();
