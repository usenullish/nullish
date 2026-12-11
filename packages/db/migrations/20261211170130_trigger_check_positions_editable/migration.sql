-- A position of an issued payslip cannot change, so that the payslip keeps reporting the working time
-- it was paid for. A change of working time is a new position. Its end can still be set, when the
-- change happens. Deleting it is refused by the reference of the payslip.
CREATE OR REPLACE FUNCTION payroll.check_positions_editable () RETURNS TRIGGER AS $$
BEGIN
  IF (
    NEW.employment_id IS DISTINCT FROM OLD.employment_id
    OR NEW.start_on IS DISTINCT FROM OLD.start_on
    OR NEW.working_time IS DISTINCT FROM OLD.working_time
    OR NEW.working_schedule_id IS DISTINCT FROM OLD.working_schedule_id
    OR NEW.activity_rate IS DISTINCT FROM OLD.activity_rate
  ) AND EXISTS (
    SELECT 1 FROM payroll.payslips WHERE position_id = OLD.id AND status != 'draft'
  ) THEN
    RAISE EXCEPTION 'Position % is used by an issued payslip and cannot be modified', OLD.id
      USING ERRCODE = 'R0001';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_position_editable
BEFORE UPDATE ON payroll.positions FOR EACH ROW
EXECUTE FUNCTION payroll.check_positions_editable ();
