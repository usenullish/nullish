-- Journal entries linked to a payslip should not be edited directly to avoid getting out of sync
-- with the payslip.
CREATE OR REPLACE FUNCTION ledger.check_journal_entry_immutable_if_payslip_linked () RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'DELETE' AND NOT core.organization_exists(OLD.organization_id) THEN
    RETURN OLD;
  END IF;

  IF EXISTS (
    SELECT 1 FROM payroll.payslip_journal_entries
    WHERE journal_entry_id = COALESCE(NEW.id, OLD.id)
  ) THEN
    RAISE EXCEPTION 'Journal entry % is linked to a payslip and cannot be modified or deleted directly',
      COALESCE(NEW.id, OLD.id)
      USING ERRCODE = 'R0001';
  END IF;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_journal_entry_immutable_if_payslip_linked
BEFORE UPDATE OR DELETE ON ledger.journal_entries FOR EACH ROW
EXECUTE FUNCTION ledger.check_journal_entry_immutable_if_payslip_linked ();
