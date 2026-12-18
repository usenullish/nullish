-- A salary certificate can only be deleted while it is a draft and its employee has no issued payslip
-- in its year: an issued one was handed out, and the year of an issued payslip has its certificate.
CREATE OR REPLACE FUNCTION payroll.check_salary_certificate_deletable () RETURNS TRIGGER AS $$
BEGIN
  IF NOT core.organization_exists(OLD.organization_id) THEN
    RETURN OLD;
  END IF;

  IF OLD.status != 'draft' THEN
    RAISE EXCEPTION 'Salary certificate % is % and cannot be deleted', OLD.id, OLD.status
      USING ERRCODE = 'R0001';
  END IF;

  IF EXISTS (
    SELECT 1 FROM payroll.payslips p
    JOIN payroll.employments e ON e.id = p.employment_id
    WHERE e.employee_id = OLD.employee_id
      AND p.status <> 'draft'
      AND extract(YEAR FROM p.start_on) = OLD.year
  ) THEN
    RAISE EXCEPTION 'Salary certificate % cannot be deleted while its employee has issued payslips in the year', OLD.id
      USING ERRCODE = 'R0001';
  END IF;

  RETURN OLD;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_salary_certificate_deletable
BEFORE DELETE ON payroll.salary_certificates FOR EACH ROW
EXECUTE FUNCTION payroll.check_salary_certificate_deletable ();
