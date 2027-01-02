-- Tells if the current caller can change data: the user always can (within the other policies), the
-- assistant only with a granted approval. An unknown or missing caller cannot, so that forgetting to
-- set it refuses the change instead of allowing it.
CREATE OR REPLACE FUNCTION auth.current_caller_can_write () RETURNS boolean AS $$
BEGIN
  RETURN CASE auth.current_caller()
    WHEN 'user' THEN true
    WHEN 'assistant' THEN chat.current_approval_is_granted()
    ELSE false
  END;
END;
$$ LANGUAGE plpgsql STABLE;
