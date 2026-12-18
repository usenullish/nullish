-- A salary certificate belongs to the organization of its employee. Since an employee never changes
-- organization (see check_organization_immutable), this also keeps the organization of the
-- certificate immutable.
CREATE OR REPLACE FUNCTION payroll.check_salary_certificates_organization () RETURNS TRIGGER AS $$
BEGIN
  IF NEW.organization_id IS DISTINCT FROM (SELECT organization_id FROM payroll.employees WHERE id = NEW.employee_id) THEN
    RAISE EXCEPTION 'organization_id must match the parent payroll.employees (row %)', NEW.id;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_parent_organization
BEFORE INSERT OR UPDATE ON payroll.salary_certificates FOR EACH ROW
EXECUTE FUNCTION payroll.check_salary_certificates_organization ();
