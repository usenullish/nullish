-- A contribution amount belongs to the organization of its employment. Since an employment never
-- changes organization (see check_employments_organization), this also keeps the organization of
-- its contribution amounts immutable.
CREATE OR REPLACE FUNCTION payroll.check_individual_contribution_amounts_organization () RETURNS TRIGGER AS $$
BEGIN
  IF NEW.organization_id IS DISTINCT FROM (SELECT organization_id FROM payroll.employments WHERE id = NEW.employment_id) THEN
    RAISE EXCEPTION 'organization_id must match the parent payroll.employments (row %)', NEW.id;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_parent_organization
BEFORE INSERT OR UPDATE ON payroll.individual_contribution_amounts FOR EACH ROW
EXECUTE FUNCTION payroll.check_individual_contribution_amounts_organization ();
