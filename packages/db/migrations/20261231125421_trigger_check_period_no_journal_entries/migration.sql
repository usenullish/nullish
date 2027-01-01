-- A period with journal entries cannot be deleted: they would no longer be in any period, and would
-- disappear from the reports. Only the deletion of the organization itself removes them together.
CREATE OR REPLACE FUNCTION ledger.check_period_no_journal_entries () RETURNS TRIGGER AS $$
BEGIN
  IF NOT core.organization_exists(OLD.organization_id) THEN
    RETURN OLD;
  END IF;

  -- Waits for the journal entries being added by other transactions, which take the same lock to get
  -- their number (see ledger.assign_journal_entry_number). They would not be seen below otherwise.
  PERFORM pg_advisory_xact_lock(hashtextextended('ledger.journal_entries.number:' || OLD.organization_id::text, 0));

  IF EXISTS (
    SELECT 1
    FROM ledger.journal_entries
    WHERE organization_id = OLD.organization_id
      AND valid_on BETWEEN OLD.start_on AND OLD.end_on
  ) THEN
    RAISE EXCEPTION 'Period % has journal entries and cannot be deleted', OLD.id
      USING ERRCODE = 'R0001';
  END IF;

  RETURN OLD;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_period_no_journal_entries
BEFORE DELETE ON ledger.periods FOR EACH ROW
EXECUTE FUNCTION ledger.check_period_no_journal_entries ();
