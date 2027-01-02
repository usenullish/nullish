-- An approval is always created as pending, only the answer of the user grants or denies it.
CREATE OR REPLACE FUNCTION chat.check_new_approval_is_pending () RETURNS TRIGGER AS $$
BEGIN
  IF NEW.status IS DISTINCT FROM 'pending' THEN
    RAISE EXCEPTION 'New approvals must be created with status pending';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_new_approval_is_pending
BEFORE INSERT ON chat.approvals FOR EACH ROW
EXECUTE FUNCTION chat.check_new_approval_is_pending ();
