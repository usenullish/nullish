-- The admin costs of a payslip belong to the organization of its payslip and of their rate.
CREATE OR REPLACE FUNCTION payroll.check_statutory_admin_costs_organization () RETURNS TRIGGER AS $$
BEGIN
  IF NEW.organization_id IS DISTINCT FROM (SELECT organization_id FROM payroll.payslips WHERE id = NEW.payslip_id) THEN
    RAISE EXCEPTION 'organization_id must match the parent payroll.payslips (row %)', NEW.id;
  END IF;

  IF NEW.organization_id IS DISTINCT FROM (SELECT organization_id FROM payroll.statutory_admin_cost_rates WHERE id = NEW.statutory_admin_cost_rate_id) THEN
    RAISE EXCEPTION 'organization_id must match the payroll.statutory_admin_cost_rates (row %)', NEW.id;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_parent_organization
BEFORE INSERT OR UPDATE ON payroll.statutory_admin_costs FOR EACH ROW
EXECUTE FUNCTION payroll.check_statutory_admin_costs_organization ();
