-- The revenue of an invoice is booked on the account of its profile, so that account must belong to
-- the same organization, be an income account and have no child accounts (postings are only allowed
-- on accounts without children).
CREATE OR REPLACE FUNCTION billing.check_profiles_account () RETURNS TRIGGER AS $$
BEGIN
  IF NEW.account_id IS NULL THEN
    RETURN NEW;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM ledger.accounts
    WHERE id = NEW.account_id
      AND organization_id = NEW.organization_id
      AND type = 'income'
  ) THEN
    RAISE EXCEPTION 'Account % is not an income account of the organization of billing profile %',
      NEW.account_id, NEW.id
      USING ERRCODE = 'R0001';
  END IF;

  IF EXISTS (
    SELECT 1 FROM ledger.accounts
    WHERE parent_id = NEW.account_id
  ) THEN
    RAISE EXCEPTION 'Account % has child accounts and cannot be the account of billing profile %',
      NEW.account_id, NEW.id
      USING ERRCODE = 'R0001';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_profiles_account
BEFORE INSERT OR UPDATE OF account_id ON billing.profiles FOR EACH ROW
EXECUTE FUNCTION billing.check_profiles_account ();
