-- The wage type of a wage must belong to the same organization and be entered by hand: the system
-- wage types (the AHV, ALV, NBU and KTG contributions) are calculated from the rates on every
-- payslip, never paid as a wage.
CREATE OR REPLACE FUNCTION payroll.check_wages_wage_type () RETURNS TRIGGER AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM payroll.wage_types
    WHERE id = NEW.wage_type_id
      AND organization_id = NEW.organization_id
  ) THEN
    RAISE EXCEPTION 'Wage type % does not belong to the organization of wage %',
      NEW.wage_type_id, NEW.id
      USING ERRCODE = 'R0001';
  END IF;

  IF EXISTS (
    SELECT 1 FROM payroll.system_wage_types
    WHERE wage_type_id = NEW.wage_type_id
  ) THEN
    RAISE EXCEPTION 'Wage type % is calculated and cannot be the wage type of wage %',
      NEW.wage_type_id, NEW.id
      USING ERRCODE = 'R0001';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_wages_wage_type
BEFORE INSERT OR UPDATE OF wage_type_id ON payroll.wages FOR EACH ROW
EXECUTE FUNCTION payroll.check_wages_wage_type ();
