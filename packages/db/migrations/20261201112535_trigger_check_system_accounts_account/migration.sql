-- The account of a system account must belong to the same organization.
CREATE OR REPLACE FUNCTION ledger.check_system_accounts_account () RETURNS TRIGGER AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM ledger.accounts
    WHERE id = NEW.account_id
      AND organization_id = NEW.organization_id
  ) THEN
    RAISE EXCEPTION 'Account % does not belong to the organization of system account %',
      NEW.account_id, NEW.id
      USING ERRCODE = 'R0001';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_system_accounts_account
BEFORE INSERT OR UPDATE OF account_id ON ledger.system_accounts FOR EACH ROW
EXECUTE FUNCTION ledger.check_system_accounts_account ();
