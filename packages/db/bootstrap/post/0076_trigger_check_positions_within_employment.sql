-- A position lies within its employment: it starts on or after the entry and ends on or before the
-- exit, when the employment has one. Checked when a position changes and when the dates of its
-- employment change.
CREATE OR REPLACE FUNCTION payroll.check_positions_within_employment () RETURNS TRIGGER AS $$
BEGIN
  IF TG_TABLE_NAME = 'positions' THEN
    IF NOT EXISTS (
      SELECT 1 FROM payroll.employments e
      WHERE e.id = NEW.employment_id
        AND daterange (NEW.start_on, NEW.end_on, '[]') <@ daterange (e.start_on, e.end_on, '[]')
    ) THEN
      RAISE EXCEPTION 'Position % must lie within the dates of its employment', NEW.id
        USING ERRCODE = 'R0001';
    END IF;
  ELSIF EXISTS (
    SELECT 1 FROM payroll.positions p
    WHERE p.employment_id = NEW.id
      AND NOT daterange (p.start_on, p.end_on, '[]') <@ daterange (NEW.start_on, NEW.end_on, '[]')
  ) THEN
    RAISE EXCEPTION 'Employment % must contain the dates of its positions', NEW.id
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

CREATE TRIGGER enforce_employment_contains_positions
BEFORE UPDATE OF start_on,
end_on ON payroll.employments FOR EACH ROW
EXECUTE FUNCTION payroll.check_positions_within_employment ();
