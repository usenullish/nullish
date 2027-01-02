-- Enforces the approval status transitions: pending -> granted/denied.
-- Granted and denied are terminal, a denied approval can never be granted afterwards.
CREATE OR REPLACE FUNCTION chat.check_approval_status_transition () RETURNS TRIGGER AS $$
BEGIN
  IF NOT (
    (OLD.status = 'pending' AND NEW.status IN ('granted', 'denied')) OR
    (OLD.status = NEW.status)
  ) THEN
    RAISE EXCEPTION 'Invalid approval status transition: % -> %', OLD.status, NEW.status;
END IF;

RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_approval_status_transition
BEFORE UPDATE ON chat.approvals FOR EACH ROW
EXECUTE FUNCTION chat.check_approval_status_transition ();
