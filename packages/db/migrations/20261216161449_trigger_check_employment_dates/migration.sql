-- The dates of an employment can only change when its positions can follow them (see
-- payroll.align_positions_for_employment_dates): its first position cannot start after it ends, its
-- last position cannot end before it starts. A position is checked against its employment in
-- payroll.check_positions_within_employment. Its exemption waivers keep starting within its years
-- (see payroll.check_exemption_waivers_within_employment), and the salary certificates of its
-- employee stay for a year of one of their employments (see
-- payroll.check_salary_certificates_within_employment).
CREATE OR REPLACE FUNCTION payroll.check_employment_dates () RETURNS TRIGGER AS $$
BEGIN
  IF NEW.start_on > (
    SELECT end_on FROM payroll.positions
    WHERE employment_id = NEW.id
    ORDER BY start_on
    LIMIT 1
  ) THEN
    RAISE EXCEPTION 'Employment % cannot start after its first position ends', NEW.id
      USING ERRCODE = 'R0001';
  END IF;

  IF NEW.end_on < (SELECT max(start_on) FROM payroll.positions WHERE employment_id = NEW.id) THEN
    RAISE EXCEPTION 'Employment % cannot end before its last position starts', NEW.id
      USING ERRCODE = 'R0001';
  END IF;

  IF EXISTS (
    SELECT 1 FROM payroll.exemption_waivers
    WHERE employment_id = NEW.id
      AND (
        start_year < extract(YEAR FROM NEW.start_on)
        OR start_year > extract(YEAR FROM NEW.end_on)
      )
  ) THEN
    RAISE EXCEPTION 'Employment % cannot leave out the start year of an exemption waiver', NEW.id
      USING ERRCODE = 'R0001';
  END IF;

  IF EXISTS (
    SELECT 1 FROM payroll.salary_certificates c
    WHERE c.employee_id = NEW.employee_id
      AND (
        c.year < extract(YEAR FROM NEW.start_on)
        OR c.year > extract(YEAR FROM NEW.end_on)
      )
      AND NOT EXISTS (
        SELECT 1 FROM payroll.employments e
        WHERE e.employee_id = NEW.employee_id
          AND e.id <> NEW.id
          AND c.year >= extract(YEAR FROM e.start_on)
          AND (e.end_on IS NULL OR c.year <= extract(YEAR FROM e.end_on))
      )
  ) THEN
    RAISE EXCEPTION 'Employment % cannot leave out the year of a salary certificate', NEW.id
      USING ERRCODE = 'R0001';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_employment_dates
BEFORE UPDATE OF start_on,
end_on ON payroll.employments FOR EACH ROW
EXECUTE FUNCTION payroll.check_employment_dates ();
