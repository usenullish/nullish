-- An exemption waiver is for a year of its employment: from the year of the entry to the year of the
-- exit, when the employment has one.
CREATE OR REPLACE FUNCTION payroll.check_exemption_waivers_within_employment () RETURNS TRIGGER AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM payroll.employments e
    WHERE e.id = NEW.employment_id
      AND NEW.year >= extract(YEAR FROM e.start_on)
      AND (e.end_on IS NULL OR NEW.year <= extract(YEAR FROM e.end_on))
  ) THEN
    RAISE EXCEPTION 'The exemption waiver % must be for a year of its employment', NEW.id
      USING ERRCODE = 'R0001';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_exemption_waiver_within_employment
BEFORE INSERT OR UPDATE OF year,
employment_id ON payroll.exemption_waivers FOR EACH ROW
EXECUTE FUNCTION payroll.check_exemption_waivers_within_employment ();
