-- An approval always belongs to the same message: moved to another one, it would approve changes the
-- user has never seen.
CREATE OR REPLACE FUNCTION chat.check_approvals_immutable () RETURNS TRIGGER AS $$
BEGIN
  IF NEW.message_id != OLD.message_id THEN
    RAISE EXCEPTION 'message_id cannot be changed once set (row %)', OLD.id;
END IF;

RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_approvals_immutable
BEFORE UPDATE ON chat.approvals FOR EACH ROW
EXECUTE FUNCTION chat.check_approvals_immutable ();
