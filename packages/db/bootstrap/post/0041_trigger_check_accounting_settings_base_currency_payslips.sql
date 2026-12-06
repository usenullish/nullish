-- The base currency of an organization cannot change once it has payslips, since they carry an
-- exchange rate to it and their amounts are rounded in it. Complements
-- check_accounting_settings_base_currency_immutable (invoices) and
-- check_accounting_settings_base_currency_journal_entries (journal entries).
CREATE OR REPLACE FUNCTION core.check_accounting_settings_base_currency_payslips () RETURNS TRIGGER AS $$
BEGIN
  IF NEW.base_currency != OLD.base_currency
     AND EXISTS (SELECT 1 FROM payroll.payslips WHERE organization_id = OLD.organization_id)
  THEN
    RAISE EXCEPTION 'base_currency cannot be changed once the organization has payslips (row %)', OLD.id;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_accounting_settings_base_currency_payslips
BEFORE UPDATE ON core.accounting_settings FOR EACH ROW
EXECUTE FUNCTION core.check_accounting_settings_base_currency_payslips ();
