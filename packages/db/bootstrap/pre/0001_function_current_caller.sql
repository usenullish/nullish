-- Reads who is making the request on behalf of the current user: the user themselves ('user') or the
-- assistant ('assistant'). Returns NULL if unset or empty.
CREATE OR REPLACE FUNCTION auth.current_caller () RETURNS text AS $$
BEGIN
RETURN NULLIF(current_setting('app.current_caller', true), '');
EXCEPTION
    WHEN OTHERS THEN
        RETURN NULL;
END;
$$ LANGUAGE plpgsql STABLE;

-- Sets the caller for the rest of the CURRENT TRANSACTION only
-- (is_local = true), see auth.set_current_user_id. Must be called inside
-- the same transaction as the queries it should scope.
CREATE OR REPLACE FUNCTION auth.set_current_caller (p_caller text) RETURNS void AS $$
BEGIN
  PERFORM set_config('app.current_caller', p_caller, true);
END;
$$ LANGUAGE plpgsql;
