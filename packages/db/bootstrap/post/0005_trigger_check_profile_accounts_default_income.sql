-- The revenue of an invoice is booked on the default income account of its profile, if set, so that
-- account must be an income account.
CREATE OR REPLACE FUNCTION billing.check_profile_accounts_default_income () RETURNS TRIGGER AS $$
BEGIN
  IF NEW.purpose = 'default_income' AND NOT EXISTS (
    SELECT 1 FROM ledger.accounts
    WHERE id = NEW.account_id
      AND type = 'income'
  ) THEN
    RAISE EXCEPTION 'Account % is not an income account and cannot be the default income account of billing profile %',
      NEW.account_id, NEW.profile_id
      USING ERRCODE = 'R0001';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_profile_accounts_default_income
BEFORE INSERT OR UPDATE OF account_id, purpose ON billing.profile_accounts FOR EACH ROW
EXECUTE FUNCTION billing.check_profile_accounts_default_income ();
