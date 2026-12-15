-- A payslip is paid for a position of its employment.
CREATE OR REPLACE FUNCTION payroll.check_payslips_position () RETURNS TRIGGER AS $$
BEGIN
  IF (
    SELECT employment_id FROM payroll.positions WHERE id = NEW.position_id
  ) IS DISTINCT FROM NEW.employment_id THEN
    RAISE EXCEPTION 'position_id must be a position of the employment of payslip %', NEW.id
      USING ERRCODE = 'R0001';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_payslip_position
BEFORE INSERT OR UPDATE OF position_id,
employment_id ON payroll.payslips FOR EACH ROW
EXECUTE FUNCTION payroll.check_payslips_position ();
