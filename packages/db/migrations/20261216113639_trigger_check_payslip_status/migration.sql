-- The status of a payslip only moves forward: draft -> issued -> paid. An issued payslip is never
-- cancelled, a correction goes on a later payslip.
CREATE OR REPLACE FUNCTION payroll.check_payslip_status_transition () RETURNS TRIGGER AS $$
BEGIN
  IF NOT (
    (OLD.status = 'draft' AND NEW.status = 'issued') OR
    (OLD.status = 'issued' AND NEW.status = 'paid') OR
    (OLD.status = NEW.status)
  ) THEN
    RAISE EXCEPTION 'Invalid payslip status transition: % -> %', OLD.status, NEW.status;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_payslip_status_transition
BEFORE UPDATE ON payroll.payslips FOR EACH ROW
EXECUTE FUNCTION payroll.check_payslip_status_transition ();
