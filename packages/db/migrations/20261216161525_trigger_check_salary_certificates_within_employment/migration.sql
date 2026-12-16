-- A salary certificate is for a year in which its employee has an employment: from the year of
-- its entry to the year of its exit, when it has one.
CREATE OR REPLACE FUNCTION payroll.check_salary_certificates_within_employment () RETURNS TRIGGER AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM payroll.employments e
    WHERE e.employee_id = NEW.employee_id
      AND NEW.year >= extract(YEAR FROM e.start_on)
      AND (e.end_on IS NULL OR NEW.year <= extract(YEAR FROM e.end_on))
  ) THEN
    RAISE EXCEPTION 'The salary certificate % must be for a year of an employment of its employee', NEW.id
      USING ERRCODE = 'R0001';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_salary_certificate_within_employment
BEFORE INSERT OR UPDATE OF year,
employee_id ON payroll.salary_certificates FOR EACH ROW
EXECUTE FUNCTION payroll.check_salary_certificates_within_employment ();
