-- On employment dates change, the positions follow: the first starts on the new start_on and the last
-- ends on the new end_on. payroll.check_employment_dates ensures they can.
CREATE OR REPLACE FUNCTION payroll.align_positions_for_employment_dates () RETURNS TRIGGER AS $$
DECLARE
  first_position_id uuid;
  last_position_id uuid;
BEGIN
  SELECT id INTO first_position_id
  FROM payroll.positions
  WHERE employment_id = NEW.id
  ORDER BY start_on
  LIMIT 1;

  SELECT id INTO last_position_id
  FROM payroll.positions
  WHERE employment_id = NEW.id
  ORDER BY start_on DESC
  LIMIT 1;

  -- One statement, so that a single position gets both dates at once.
  UPDATE payroll.positions
  SET
    start_on = CASE WHEN id = first_position_id THEN NEW.start_on ELSE start_on END,
    end_on = CASE WHEN id = last_position_id THEN NEW.end_on ELSE end_on END
  WHERE id IN (first_position_id, last_position_id)
    AND (
      (id = first_position_id AND start_on IS DISTINCT FROM NEW.start_on)
      OR (id = last_position_id AND end_on IS DISTINCT FROM NEW.end_on)
    );

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER align_positions_after_employment_dates_update
AFTER UPDATE OF start_on,
end_on ON payroll.employments FOR EACH ROW WHEN (
  OLD.start_on IS DISTINCT FROM NEW.start_on
  OR OLD.end_on IS DISTINCT FROM NEW.end_on
)
EXECUTE FUNCTION payroll.align_positions_for_employment_dates ();
