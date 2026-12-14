-- A line of a payslip belongs to the organization of its payslip and of its wage type.
CREATE OR REPLACE FUNCTION payroll.check_lines_organization () RETURNS TRIGGER AS $$
BEGIN
  IF NEW.organization_id IS DISTINCT FROM (SELECT organization_id FROM payroll.payslips WHERE id = NEW.payslip_id) THEN
    RAISE EXCEPTION 'organization_id must match the parent payroll.payslips (row %)', NEW.id;
  END IF;

  IF NEW.organization_id IS DISTINCT FROM (SELECT organization_id FROM payroll.wage_types WHERE id = NEW.wage_type_id) THEN
    RAISE EXCEPTION 'organization_id must match the payroll.wage_types (row %)', NEW.id;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_parent_organization
BEFORE INSERT OR UPDATE ON payroll.lines FOR EACH ROW
EXECUTE FUNCTION payroll.check_lines_organization ();
