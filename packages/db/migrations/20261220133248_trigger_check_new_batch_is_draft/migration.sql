-- A batch is always created as a draft, it is issued afterwards.
CREATE OR REPLACE FUNCTION payroll.check_new_batch_is_draft () RETURNS TRIGGER AS $$
BEGIN
  IF NEW.status IS DISTINCT FROM 'draft' THEN
    RAISE EXCEPTION 'New batches must be created with status draft';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_new_batch_is_draft
BEFORE INSERT ON payroll.batches FOR EACH ROW
EXECUTE FUNCTION payroll.check_new_batch_is_draft ();
