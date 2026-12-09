-- A contribution of a wage type belongs to the organization of its wage type.
CREATE OR REPLACE FUNCTION payroll.check_wage_type_contributions_organization () RETURNS TRIGGER AS $$
BEGIN
  IF NEW.organization_id IS DISTINCT FROM (SELECT organization_id FROM payroll.wage_types WHERE id = NEW.wage_type_id) THEN
    RAISE EXCEPTION 'organization_id must match the parent payroll.wage_types (row %)', NEW.id;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_parent_organization
BEFORE INSERT OR UPDATE ON payroll.wage_type_contributions FOR EACH ROW
EXECUTE FUNCTION payroll.check_wage_type_contributions_organization ();
