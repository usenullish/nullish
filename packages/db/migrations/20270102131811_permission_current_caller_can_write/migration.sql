-- Grants the authenticated_user role the right to run the checks its policies use.
GRANT
EXECUTE ON FUNCTION chat.current_approval_is_granted () TO authenticated_user;

GRANT
EXECUTE ON FUNCTION auth.current_caller_can_write () TO authenticated_user;
