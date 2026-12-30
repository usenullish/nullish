-- A period is always created as open, it is closed afterwards.
CREATE OR REPLACE FUNCTION ledger.check_new_period_is_open () RETURNS TRIGGER AS $$
BEGIN
  IF NEW.status IS DISTINCT FROM 'open' THEN
    RAISE EXCEPTION 'New periods must be created with status open';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_new_period_is_open
BEFORE INSERT ON ledger.periods FOR EACH ROW
EXECUTE FUNCTION ledger.check_new_period_is_open ();
