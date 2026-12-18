-- A payslip only goes into a draft batch: an issued or paid batch takes no new payslip.
CREATE OR REPLACE FUNCTION payroll.check_payslips_batch_draft () RETURNS TRIGGER AS $$
BEGIN
  IF (SELECT status FROM payroll.batches WHERE id = NEW.batch_id) <> 'draft' THEN
    RAISE EXCEPTION 'Batch % is not a draft and takes no new payslip', NEW.batch_id
      USING ERRCODE = 'R0001';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_payslip_batch_draft
BEFORE INSERT OR UPDATE OF batch_id ON payroll.payslips FOR EACH ROW
EXECUTE FUNCTION payroll.check_payslips_batch_draft ();
