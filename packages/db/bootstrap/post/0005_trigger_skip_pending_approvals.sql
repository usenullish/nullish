-- An approval can only be answered while the conversation waits for it: when the user writes something
-- else instead, the approvals still pending in the conversation are skipped. A card left open, e.g. in
-- another tab, can therefore no longer be confirmed.
--
-- ⚠️ SECURITY DEFINER: this function runs with full database rights, not the user's, so that the
-- approvals are skipped whatever the policies let the one who adds the message update.
CREATE OR REPLACE FUNCTION chat.skip_pending_approvals () RETURNS TRIGGER AS $$
BEGIN
  UPDATE chat.approvals a
  SET status = 'skipped'
  FROM chat.messages m
  WHERE m.id = a.message_id
    AND m.conversation_id = NEW.conversation_id
    AND a.status = 'pending';

RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER
SET
  search_path = '';

CREATE TRIGGER skip_pending_approvals_on_user_message
AFTER INSERT ON chat.messages FOR EACH ROW WHEN (NEW.role = 'user')
EXECUTE FUNCTION chat.skip_pending_approvals ();
