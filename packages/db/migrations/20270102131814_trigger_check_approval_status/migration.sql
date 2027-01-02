-- Enforces the approval status transitions: pending -> granted/denied/skipped.
-- Granted, denied and skipped are terminal. Setting the same status again is refused too, so that of two
-- answers (e.g. a double click) only the first one succeeds and the changes run once.
CREATE OR REPLACE FUNCTION chat.check_approval_status_transition () RETURNS TRIGGER AS $$
BEGIN
  IF NOT (OLD.status = 'pending' AND NEW.status IN ('granted', 'denied', 'skipped')) THEN
    RAISE EXCEPTION 'Invalid approval status transition: % -> %', OLD.status, NEW.status;
END IF;

RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_approval_status_transition
BEFORE UPDATE OF status ON chat.approvals FOR EACH ROW
EXECUTE FUNCTION chat.check_approval_status_transition ();
