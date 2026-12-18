-- A year whose salary certificate is issued is closed for its employee: no payslip can be added to it
-- or moved into it, since the certificate handed out would not tell it.
CREATE OR REPLACE FUNCTION payroll.check_payslips_salary_certificate_issued () RETURNS TRIGGER AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM payroll.salary_certificates c
    JOIN payroll.employments e ON e.employee_id = c.employee_id
    WHERE e.id = NEW.employment_id
      AND c.year = extract(YEAR FROM NEW.start_on)
      AND c.status = 'issued'
  ) THEN
    RAISE EXCEPTION 'Payslip % falls in a year whose salary certificate is issued', NEW.id
      USING ERRCODE = 'R0001';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_payslips_salary_certificate_issued
BEFORE INSERT OR UPDATE OF start_on,
employment_id ON payroll.payslips FOR EACH ROW
EXECUTE FUNCTION payroll.check_payslips_salary_certificate_issued ();
