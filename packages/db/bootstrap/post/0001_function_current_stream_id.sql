-- Reads the id of the stream ("the browser tab") making the change. Returns NULL if
-- unset or empty, e.g. when the change is made by the assistant or the MCP server.
CREATE OR REPLACE FUNCTION core.current_stream_id () RETURNS text AS $$
BEGIN
RETURN NULLIF(current_setting('app.current_stream_id', true), '');
EXCEPTION
    WHEN OTHERS THEN
        RETURN NULL;
END;
$$ LANGUAGE plpgsql STABLE;

-- Sets the id of the stream for the rest of the CURRENT TRANSACTION only
-- (is_local = true), see auth.set_current_user_id. Must be called inside
-- the same transaction as the change.
CREATE OR REPLACE FUNCTION core.set_current_stream_id (p_stream_id text) RETURNS void AS $$
BEGIN
  PERFORM set_config('app.current_stream_id', p_stream_id, true);
END;
$$ LANGUAGE plpgsql;
