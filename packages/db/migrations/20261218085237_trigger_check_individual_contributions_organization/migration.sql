-- An individual contribution of a payslip belongs to the organization of its payslip and of its
-- amount, and its amount is one of the employment of the payslip, e.g. the BVG of another employee
-- cannot be added to a payslip.
CREATE OR REPLACE FUNCTION payroll.check_individual_contributions_organization () RETURNS TRIGGER AS $$
BEGIN
  IF NEW.organization_id IS DISTINCT FROM (SELECT organization_id FROM payroll.payslips WHERE id = NEW.payslip_id) THEN
    RAISE EXCEPTION 'organization_id must match the parent payroll.payslips (row %)', NEW.id;
  END IF;

  IF NEW.organization_id IS DISTINCT FROM (SELECT organization_id FROM payroll.individual_contribution_amounts WHERE id = NEW.individual_contribution_amount_id) THEN
    RAISE EXCEPTION 'organization_id must match the payroll.individual_contribution_amounts (row %)', NEW.id;
  END IF;

  IF (SELECT employment_id FROM payroll.payslips WHERE id = NEW.payslip_id)
     IS DISTINCT FROM (SELECT employment_id FROM payroll.individual_contribution_amounts WHERE id = NEW.individual_contribution_amount_id) THEN
    RAISE EXCEPTION 'The amount of the individual contribution % must be one of the employment of its payslip', NEW.id;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_parent_organization
BEFORE INSERT OR UPDATE ON payroll.individual_contributions FOR EACH ROW
EXECUTE FUNCTION payroll.check_individual_contributions_organization ();
