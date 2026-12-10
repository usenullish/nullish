-- An employment has at least one position, checked at the end of the transaction so that an
-- employment and its first position can be inserted together. Checked when an employment is created
-- and when a position is deleted or moved. An employment deleted in the same transaction is skipped.
CREATE OR REPLACE FUNCTION payroll.check_employments_have_position () RETURNS TRIGGER AS $$
DECLARE
  affected_employment_id uuid;
BEGIN
  IF TG_TABLE_NAME = 'employments' THEN
    affected_employment_id := NEW.id;
  ELSE
    affected_employment_id := OLD.employment_id;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM payroll.employments WHERE id = affected_employment_id) THEN
    RETURN NULL;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM payroll.positions WHERE employment_id = affected_employment_id) THEN
    RAISE EXCEPTION 'Employment % needs at least one position', affected_employment_id
      USING ERRCODE = 'R0001';
  END IF;

  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE CONSTRAINT TRIGGER enforce_employment_has_position_on_insert
AFTER INSERT ON payroll.employments
DEFERRABLE INITIALLY DEFERRED FOR EACH ROW
EXECUTE FUNCTION payroll.check_employments_have_position ();

CREATE CONSTRAINT TRIGGER enforce_employment_has_position_on_position_change
AFTER DELETE OR UPDATE OF employment_id ON payroll.positions
DEFERRABLE INITIALLY DEFERRED FOR EACH ROW
EXECUTE FUNCTION payroll.check_employments_have_position ();
