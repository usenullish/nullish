-- Grants the authenticated_user role the right to set and read the id of the stream making a change,
-- like the functions of the current user id.
GRANT
EXECUTE ON FUNCTION core.current_stream_id () TO authenticated_user;

GRANT
EXECUTE ON FUNCTION core.set_current_stream_id (text) TO authenticated_user;
