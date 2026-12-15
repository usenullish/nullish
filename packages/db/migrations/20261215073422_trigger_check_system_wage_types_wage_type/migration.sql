-- The wage type of a system wage type must belong to the same organization.
CREATE OR REPLACE FUNCTION payroll.check_system_wage_types_wage_type () RETURNS TRIGGER AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM payroll.wage_types
    WHERE id = NEW.wage_type_id
      AND organization_id = NEW.organization_id
  ) THEN
    RAISE EXCEPTION 'Wage type % does not belong to the organization of system wage type %',
      NEW.wage_type_id, NEW.id
      USING ERRCODE = 'R0001';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_system_wage_types_wage_type
BEFORE INSERT OR UPDATE OF wage_type_id ON payroll.system_wage_types FOR EACH ROW
EXECUTE FUNCTION payroll.check_system_wage_types_wage_type ();
