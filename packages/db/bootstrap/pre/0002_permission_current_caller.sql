-- Grants the authenticated_user role the right to set and read the caller, like the functions of the
-- current user id.
GRANT
EXECUTE ON FUNCTION auth.current_caller () TO authenticated_user;

GRANT
EXECUTE ON FUNCTION auth.set_current_caller (text) TO authenticated_user;
