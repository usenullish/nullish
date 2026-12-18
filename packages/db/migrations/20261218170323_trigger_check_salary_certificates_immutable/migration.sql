-- A salary certificate is the one of its employee for its year. Neither changes afterwards.
CREATE OR REPLACE FUNCTION payroll.check_salary_certificates_immutable () RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'The employee and the year of salary certificate % cannot change', OLD.id
    USING ERRCODE = 'R0001';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_salary_certificates_immutable
BEFORE UPDATE OF employee_id,
year ON payroll.salary_certificates FOR EACH ROW WHEN (
  OLD.employee_id IS DISTINCT FROM NEW.employee_id
  OR OLD.year IS DISTINCT FROM NEW.year
)
EXECUTE FUNCTION payroll.check_salary_certificates_immutable ();
