-- A statutory contribution of a payslip belongs to the organization of its payslip.
CREATE OR REPLACE FUNCTION payroll.check_statutory_contributions_organization () RETURNS TRIGGER AS $$
BEGIN
  IF NEW.organization_id IS DISTINCT FROM (SELECT organization_id FROM payroll.payslips WHERE id = NEW.payslip_id) THEN
    RAISE EXCEPTION 'organization_id must match the parent payroll.payslips (row %)', NEW.id;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_parent_organization
BEFORE INSERT OR UPDATE ON payroll.statutory_contributions FOR EACH ROW
EXECUTE FUNCTION payroll.check_statutory_contributions_organization ();
