-- The status of a salary certificate only moves forward: draft -> issued. It is issued once its year
-- is complete: its employee has a social insurance number, no draft payslip left in the year and an
-- issued payslip up to the last day of their employments in the year, the 31st of December or their
-- exit. A payslip paid after the exit, e.g. a bonus, falls in a year without employment, which has
-- no last day to reach.
CREATE OR REPLACE FUNCTION payroll.check_salary_certificate_status () RETURNS TRIGGER AS $$
DECLARE
  last_day date;
BEGIN
  IF NOT (OLD.status = 'draft' AND NEW.status = 'issued') THEN
    RAISE EXCEPTION 'Invalid salary certificate status transition: % -> %', OLD.status, NEW.status
      USING ERRCODE = 'R0001';
  END IF;

  IF (SELECT social_insurance_number FROM payroll.employees WHERE id = NEW.employee_id) IS NULL THEN
    RAISE EXCEPTION 'Salary certificate % cannot be issued without the social insurance number of its employee', NEW.id
      USING ERRCODE = 'R0001';
  END IF;

  IF EXISTS (
    SELECT 1 FROM payroll.payslips p
    JOIN payroll.employments e ON e.id = p.employment_id
    WHERE e.employee_id = NEW.employee_id
      AND p.status = 'draft'
      AND extract(YEAR FROM p.start_on) = NEW.year
  ) THEN
    RAISE EXCEPTION 'Salary certificate % cannot be issued while its employee has draft payslips in the year', NEW.id
      USING ERRCODE = 'R0001';
  END IF;

  -- The last day the employee is employed in the year: the 31st of December, or their exit when they
  -- leave during the year and do not come back. NULL when no employment falls in the year.
  SELECT max(least(coalesce(e.end_on, make_date(NEW.year, 12, 31)), make_date(NEW.year, 12, 31)))
  INTO last_day
  FROM payroll.employments e
  WHERE e.employee_id = NEW.employee_id
    AND e.start_on <= make_date(NEW.year, 12, 31)
    AND (e.end_on IS NULL OR e.end_on >= make_date(NEW.year, 1, 1));

  IF last_day IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM payroll.payslips p
    JOIN payroll.employments e ON e.id = p.employment_id
    WHERE e.employee_id = NEW.employee_id
      AND p.status <> 'draft'
      AND p.start_on <= last_day
      AND p.end_on >= last_day
  ) THEN
    RAISE EXCEPTION 'Salary certificate % cannot be issued before its employee is paid up to the end of the year or their exit (%)', NEW.id, last_day
      USING ERRCODE = 'R0001';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_salary_certificate_status
BEFORE UPDATE OF status ON payroll.salary_certificates FOR EACH ROW WHEN (OLD.status IS DISTINCT FROM NEW.status)
EXECUTE FUNCTION payroll.check_salary_certificate_status ();
