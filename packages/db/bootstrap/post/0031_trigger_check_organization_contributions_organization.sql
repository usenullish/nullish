-- An organization contribution of a payslip belongs to the organization of its payslip and of its rate.
CREATE OR REPLACE FUNCTION payroll.check_organization_contributions_organization () RETURNS TRIGGER AS $$
BEGIN
  IF NEW.organization_id IS DISTINCT FROM (SELECT organization_id FROM payroll.payslips WHERE id = NEW.payslip_id) THEN
    RAISE EXCEPTION 'organization_id must match the parent payroll.payslips (row %)', NEW.id;
  END IF;

  IF NEW.organization_id IS DISTINCT FROM (SELECT organization_id FROM payroll.organization_contribution_rates WHERE id = NEW.organization_contribution_rate_id) THEN
    RAISE EXCEPTION 'organization_id must match the payroll.organization_contribution_rates (row %)', NEW.id;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_parent_organization
BEFORE INSERT OR UPDATE ON payroll.organization_contributions FOR EACH ROW
EXECUTE FUNCTION payroll.check_organization_contributions_organization ();
