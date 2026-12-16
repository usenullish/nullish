-- Replaces ledger.check_journal_entry_described (20261105163318_trigger_check_journal_entry_described)
-- to exempt the entries linked to a batch or a payslip as well, like the invoices: the payslips
-- document them. Also checks the entry again when its link to a batch or a payslip is deleted.
CREATE OR REPLACE FUNCTION ledger.check_journal_entry_described () RETURNS TRIGGER AS $$
DECLARE
  affected_entry_id uuid;
  entry_reference text;
BEGIN
  IF TG_TABLE_NAME = 'journal_entries' THEN
    affected_entry_id := NEW.id;
  ELSIF TG_OP = 'DELETE' THEN
    affected_entry_id := OLD.journal_entry_id;
  ELSE
    affected_entry_id := NEW.journal_entry_id;
  END IF;

  SELECT reference INTO entry_reference
  FROM ledger.journal_entries
  WHERE id = affected_entry_id;

  -- The entry was deleted in the same transaction.
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  IF btrim(COALESCE(entry_reference, '')) <> '' THEN
    RETURN NULL;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM ledger.postings
    WHERE journal_entry_id = affected_entry_id
  ) THEN
    RETURN NULL;
  END IF;

  IF EXISTS (
    SELECT 1 FROM billing.invoice_journal_entries
    WHERE journal_entry_id = affected_entry_id
  ) THEN
    RETURN NULL;
  END IF;

  IF EXISTS (
    SELECT 1 FROM ledger.period_journal_entries
    WHERE journal_entry_id = affected_entry_id
  ) THEN
    RETURN NULL;
  END IF;

  IF EXISTS (
    SELECT 1 FROM banking.movement_journal_entries
    WHERE journal_entry_id = affected_entry_id
  ) THEN
    RETURN NULL;
  END IF;

  IF EXISTS (
    SELECT 1 FROM payroll.batch_journal_entries
    WHERE journal_entry_id = affected_entry_id
  ) THEN
    RETURN NULL;
  END IF;

  IF EXISTS (
    SELECT 1 FROM payroll.payslip_journal_entries
    WHERE journal_entry_id = affected_entry_id
  ) THEN
    RETURN NULL;
  END IF;

  IF EXISTS (
    SELECT 1 FROM ledger.postings
    WHERE journal_entry_id = affected_entry_id
      AND btrim(COALESCE(description, '')) <> ''
  ) THEN
    RETURN NULL;
  END IF;

  RAISE EXCEPTION 'Journal entry % needs a reference or at least one posting with a description',
    affected_entry_id
    USING ERRCODE = 'R0001';
END;
$$ LANGUAGE plpgsql;

CREATE CONSTRAINT TRIGGER enforce_journal_entry_described_on_batch_unlink
AFTER DELETE ON payroll.batch_journal_entries
DEFERRABLE INITIALLY DEFERRED FOR EACH ROW
EXECUTE FUNCTION ledger.check_journal_entry_described ();

CREATE CONSTRAINT TRIGGER enforce_journal_entry_described_on_payslip_unlink
AFTER DELETE ON payroll.payslip_journal_entries
DEFERRABLE INITIALLY DEFERRED FOR EACH ROW
EXECUTE FUNCTION ledger.check_journal_entry_described ();
