-- The parent of an account must belong to the same organization.
CREATE OR REPLACE FUNCTION ledger.check_accounts_parent () RETURNS TRIGGER AS $$
BEGIN
  IF NEW.parent_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM ledger.accounts
    WHERE id = NEW.parent_id
      AND organization_id = NEW.organization_id
  ) THEN
    RAISE EXCEPTION 'Parent account % does not belong to the organization of account %',
      NEW.parent_id, NEW.id
      USING ERRCODE = 'R0001';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_accounts_parent
BEFORE INSERT OR UPDATE OF parent_id ON ledger.accounts FOR EACH ROW
EXECUTE FUNCTION ledger.check_accounts_parent ();
