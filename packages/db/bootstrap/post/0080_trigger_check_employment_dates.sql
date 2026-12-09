-- The dates of an employment can only change when its positions still lie within them. A position is
-- checked against its employment in payroll.check_positions_within_employment.
CREATE OR REPLACE FUNCTION payroll.check_employment_dates () RETURNS TRIGGER AS $$
BEGIN
  IF EXISTS (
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

CREATE TRIGGER enforce_employment_dates
BEFORE UPDATE OF start_on,
end_on ON payroll.employments FOR EACH ROW
EXECUTE FUNCTION payroll.check_employment_dates ();
