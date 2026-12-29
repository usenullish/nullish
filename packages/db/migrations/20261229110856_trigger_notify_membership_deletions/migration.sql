-- Notifies a listener (the server) that a user is no longer a member of an organization, because they were removed,
-- left it or the organization was deleted, so that it can tell their open pages and end their streams.
--
-- It has its own channel because the payload contains the user, while the changes of an organization are
-- broadcast to all its members.
CREATE OR REPLACE FUNCTION core.notify_membership_deletions () RETURNS TRIGGER AS $$
BEGIN
  PERFORM pg_notify(
    'membership_deletions',
    json_build_object(
      'streamId', core.current_stream_id(),
      'organizationId', OLD.organization_id,
      'userId', OLD.user_id
    )::text
  );

RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER notify_membership_deletions
AFTER DELETE ON core.memberships FOR EACH ROW
EXECUTE FUNCTION core.notify_membership_deletions ();
