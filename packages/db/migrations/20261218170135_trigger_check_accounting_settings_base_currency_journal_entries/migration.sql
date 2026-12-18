-- The base currency of an organization cannot change once it has journal entries, since their
-- postings carry an exchange rate to it. Complements check_accounting_settings_base_currency_immutable,
-- which refuses the change once the organization has invoices.
CREATE OR REPLACE FUNCTION core.check_accounting_settings_base_currency_journal_entries () RETURNS TRIGGER AS $$
BEGIN
  IF NEW.base_currency != OLD.base_currency
     AND EXISTS (SELECT 1 FROM ledger.journal_entries WHERE organization_id = OLD.organization_id)
  THEN
    RAISE EXCEPTION 'base_currency cannot be changed once the organization has journal entries (row %)', OLD.id;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_accounting_settings_base_currency_journal_entries
BEFORE UPDATE ON core.accounting_settings FOR EACH ROW
EXECUTE FUNCTION core.check_accounting_settings_base_currency_journal_entries ();
