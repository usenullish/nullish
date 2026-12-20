-- An issued salary certificate reads its dates from the employments of its year, so the dates of an
-- employment cannot change within that year anymore.
--
-- For example, Jane's certificate of 2026 is issued and says she worked from January to December:
-- - ending her employment in November 2026 is refused, the certificate would be wrong;
-- - ending it in March 2027 is accepted, she still worked the whole of 2026.
--
-- An end before the start is skipped here so that the check employments_end_after_start refuses it.
CREATE OR REPLACE FUNCTION payroll.check_employments_salary_certificate_issued () RETURNS TRIGGER AS $$
BEGIN
  IF NEW.end_on < NEW.start_on THEN
    RETURN NEW;
  END IF;

  IF EXISTS (
    SELECT 1
    FROM payroll.salary_certificates c
    WHERE c.employee_id = OLD.employee_id
      AND c.status = 'issued'
      AND daterange(OLD.start_on, OLD.end_on, '[]') * daterange(make_date(c.year, 1, 1), make_date(c.year, 12, 31), '[]')
        != daterange(NEW.start_on, NEW.end_on, '[]') * daterange(make_date(c.year, 1, 1), make_date(c.year, 12, 31), '[]')
  ) THEN
    RAISE EXCEPTION 'The dates of the employment % cannot change in a year whose salary certificate is issued', OLD.id
      USING ERRCODE = 'R0001';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_employments_salary_certificate_issued
BEFORE UPDATE OF start_on,
end_on ON payroll.employments FOR EACH ROW
EXECUTE FUNCTION payroll.check_employments_salary_certificate_issued ();
