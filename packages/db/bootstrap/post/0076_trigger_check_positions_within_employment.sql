-- A position lies within its employment: it starts on or after the entry and ends on or before the
-- exit, when the employment has one. The dates of the employment are checked against its positions
-- in payroll.check_employment_dates.
--
-- An end before the start is skipped here so that the check
-- positions_end_after_start refuses it: this trigger runs first, and the range would fail to build.
-- This to avoid a trigger execution order issue.
CREATE OR REPLACE FUNCTION payroll.check_positions_within_employment () RETURNS TRIGGER AS $$
BEGIN
  IF NEW.end_on < NEW.start_on THEN
    RETURN NEW;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM payroll.employments e
    WHERE e.id = NEW.employment_id
      AND daterange (NEW.start_on, NEW.end_on, '[]') <@ daterange (e.start_on, e.end_on, '[]')
  ) THEN
    RAISE EXCEPTION 'Position % must lie within the dates of its employment', NEW.id
      USING ERRCODE = 'R0001';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_position_within_employment
BEFORE INSERT OR UPDATE OF start_on,
end_on,
employment_id ON payroll.positions FOR EACH ROW
EXECUTE FUNCTION payroll.check_positions_within_employment ();
