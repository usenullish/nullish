-- An account of a profile is used to book journal entries, so it must belong to the same organization
-- and have no child accounts (postings are only allowed on accounts without children).
CREATE OR REPLACE FUNCTION billing.check_profile_accounts_ledger_account () RETURNS TRIGGER AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM ledger.accounts
    WHERE id = NEW.account_id
      AND organization_id = NEW.organization_id
  ) THEN
    RAISE EXCEPTION 'Account % does not belong to the organization of billing profile %',
      NEW.account_id, NEW.profile_id
      USING ERRCODE = 'R0001';
  END IF;

  IF EXISTS (
    SELECT 1 FROM ledger.accounts
    WHERE parent_id = NEW.account_id
  ) THEN
    RAISE EXCEPTION 'Account % has child accounts and cannot be an account of billing profile %',
      NEW.account_id, NEW.profile_id
      USING ERRCODE = 'R0001';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_profile_accounts_ledger_account
BEFORE INSERT OR UPDATE OF account_id ON billing.profile_accounts FOR EACH ROW
EXECUTE FUNCTION billing.check_profile_accounts_ledger_account ();
