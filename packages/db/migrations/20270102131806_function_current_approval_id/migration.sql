-- Reads the id of the approval the assistant acts with. Returns NULL if unset or empty, i.e. when the
-- user has not approved anything, or if it is not a valid id.
CREATE OR REPLACE FUNCTION chat.current_approval_id () RETURNS uuid AS $$
BEGIN
RETURN NULLIF(current_setting('app.current_approval_id', true), '')::uuid;
EXCEPTION
    WHEN OTHERS THEN
        RETURN NULL;
END;
$$ LANGUAGE plpgsql STABLE;

-- Sets the id of the approval for the rest of the CURRENT TRANSACTION only
-- (is_local = true), see auth.set_current_user_id. Must be called inside
-- the same transaction as the change.
CREATE OR REPLACE FUNCTION chat.set_current_approval_id (p_approval_id uuid) RETURNS void AS $$
BEGIN
  PERFORM set_config('app.current_approval_id', p_approval_id::text, true);
END;
$$ LANGUAGE plpgsql;
