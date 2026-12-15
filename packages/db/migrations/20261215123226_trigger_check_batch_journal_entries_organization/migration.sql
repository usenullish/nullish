-- A link between a batch and a journal entry belongs to the organization of its batch.
CREATE OR REPLACE FUNCTION payroll.check_batch_journal_entries_organization () RETURNS TRIGGER AS $$
BEGIN
  IF NEW.organization_id IS DISTINCT FROM (SELECT organization_id FROM payroll.batches WHERE id = NEW.batch_id) THEN
    RAISE EXCEPTION 'organization_id must match the parent payroll.batches (row %)', NEW.id;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_parent_organization
BEFORE INSERT OR UPDATE ON payroll.batch_journal_entries FOR EACH ROW
EXECUTE FUNCTION payroll.check_batch_journal_entries_organization ();
