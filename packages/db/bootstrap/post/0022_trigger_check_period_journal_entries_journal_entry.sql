-- The journal entry linked to a period must belong to the same organization.
CREATE OR REPLACE FUNCTION ledger.check_period_journal_entries_journal_entry () RETURNS TRIGGER AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM ledger.journal_entries
    WHERE id = NEW.journal_entry_id
      AND organization_id = NEW.organization_id
  ) THEN
    RAISE EXCEPTION 'Journal entry % does not belong to the organization of period %',
      NEW.journal_entry_id, NEW.period_id
      USING ERRCODE = 'R0001';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_period_journal_entries_journal_entry
BEFORE INSERT OR UPDATE OF journal_entry_id ON ledger.period_journal_entries FOR EACH ROW
EXECUTE FUNCTION ledger.check_period_journal_entries_journal_entry ();
