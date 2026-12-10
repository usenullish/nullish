-- The account of a wage type must belong to the same organization and have no child accounts
-- (postings are only allowed on accounts without children).
CREATE OR REPLACE FUNCTION payroll.check_wage_types_account () RETURNS TRIGGER AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM ledger.accounts
    WHERE id = NEW.account_id
      AND organization_id = NEW.organization_id
  ) THEN
    RAISE EXCEPTION 'Account % does not belong to the organization of wage type %',
      NEW.account_id, NEW.id
      USING ERRCODE = 'R0001';
  END IF;

  IF EXISTS (
    SELECT 1 FROM ledger.accounts
    WHERE parent_id = NEW.account_id
  ) THEN
    RAISE EXCEPTION 'Account % has child accounts and cannot be the account of wage type %',
      NEW.account_id, NEW.id
      USING ERRCODE = 'R0001';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_wage_types_account
BEFORE INSERT OR UPDATE OF account_id ON payroll.wage_types FOR EACH ROW
EXECUTE FUNCTION payroll.check_wage_types_account ();
