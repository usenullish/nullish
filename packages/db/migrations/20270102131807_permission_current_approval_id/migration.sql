-- Grants the authenticated_user role the right to set and read the id of the current approval, like the
-- functions of the current user id.
GRANT
EXECUTE ON FUNCTION chat.current_approval_id () TO authenticated_user;

GRANT
EXECUTE ON FUNCTION chat.set_current_approval_id (uuid) TO authenticated_user;
