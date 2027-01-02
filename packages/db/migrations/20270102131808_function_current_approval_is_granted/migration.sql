-- Tells if the current approval is granted. Row-level security applies to the approvals, so the one of
-- another user is never found.
--
-- In PL/pgSQL on purpose: the policies use this function, so it is created before the table
-- chat.approvals, which PL/pgSQL only looks up when the function runs.
CREATE OR REPLACE FUNCTION chat.current_approval_is_granted () RETURNS boolean AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1
    FROM chat.approvals
    WHERE id = chat.current_approval_id()
      AND status = 'granted'
  );
END;
$$ LANGUAGE plpgsql STABLE;
