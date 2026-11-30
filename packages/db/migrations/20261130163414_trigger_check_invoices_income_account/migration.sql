-- The income account of an invoice must belong to the same organization, be an income account and
-- have no child accounts (postings are only allowed on accounts without children).
CREATE OR REPLACE FUNCTION billing.check_invoices_income_account () RETURNS TRIGGER AS $$
BEGIN
  IF NEW.income_account_id IS NULL THEN
    RETURN NEW;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM ledger.accounts
    WHERE id = NEW.income_account_id
      AND organization_id = NEW.organization_id
      AND type = 'income'
  ) THEN
    RAISE EXCEPTION 'Account % is not an income account of the organization of invoice %',
      NEW.income_account_id, NEW.id
      USING ERRCODE = 'R0001';
  END IF;

  IF EXISTS (
    SELECT 1 FROM ledger.accounts
    WHERE parent_id = NEW.income_account_id
  ) THEN
    RAISE EXCEPTION 'Account % has child accounts and cannot be the income account of invoice %',
      NEW.income_account_id, NEW.id
      USING ERRCODE = 'R0001';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_invoices_income_account
BEFORE INSERT OR UPDATE OF income_account_id ON billing.invoices FOR EACH ROW
EXECUTE FUNCTION billing.check_invoices_income_account ();
