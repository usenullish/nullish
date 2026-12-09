-- The working schedule of an employment belongs to the organization of the employment.
CREATE OR REPLACE FUNCTION payroll.check_employments_working_schedule () RETURNS TRIGGER AS $$
BEGIN
  IF NEW.organization_id IS DISTINCT FROM (
    SELECT organization_id FROM payroll.working_schedules WHERE id = NEW.working_schedule_id
  ) THEN
    RAISE EXCEPTION 'working_schedule_id must belong to the organization of employment %', NEW.id;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_employment_working_schedule
BEFORE INSERT OR UPDATE OF working_schedule_id,
organization_id ON payroll.employments FOR EACH ROW
EXECUTE FUNCTION payroll.check_employments_working_schedule ();
