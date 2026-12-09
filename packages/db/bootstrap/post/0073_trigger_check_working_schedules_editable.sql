-- The weekly hours of a working schedule cannot change once an employment referencing it has an
-- issued payslip, since the weekly hours of the employment are computed from them and the payslip
-- would report other hours than the ones it was issued with. A change of the hours of the
-- organization is a new working schedule. The description can still change.
CREATE OR REPLACE FUNCTION payroll.check_working_schedules_editable () RETURNS TRIGGER AS $$
BEGIN
  IF NEW.weekly_hours IS DISTINCT FROM OLD.weekly_hours AND EXISTS (
    SELECT 1
    FROM payroll.payslips p
    JOIN payroll.employments e ON e.id = p.employment_id
    WHERE e.working_schedule_id = OLD.id AND p.status != 'draft'
  ) THEN
    RAISE EXCEPTION 'Working schedule % is used by an issued payslip and its weekly hours cannot be modified', OLD.id
      USING ERRCODE = 'R0001';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_working_schedule_editable
BEFORE UPDATE OF weekly_hours ON payroll.working_schedules FOR EACH ROW
EXECUTE FUNCTION payroll.check_working_schedules_editable ();
