-- A payslip never moves to another employment.
CREATE OR REPLACE FUNCTION payroll.check_payslips_employment_immutable () RETURNS TRIGGER AS $$
BEGIN
  IF NEW.employment_id != OLD.employment_id THEN
    RAISE EXCEPTION 'employment_id cannot be changed once set (row %)', OLD.id;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_payslips_employment_immutable
BEFORE UPDATE ON payroll.payslips FOR EACH ROW
EXECUTE FUNCTION payroll.check_payslips_employment_immutable ();
