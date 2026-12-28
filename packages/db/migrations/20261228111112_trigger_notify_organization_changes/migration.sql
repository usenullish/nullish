-- Notifies a listener (the server) that data of an organization changed, so that it can tell the members who
-- have the organization open to reload it.
CREATE OR REPLACE FUNCTION core.notify_organization_changes () RETURNS TRIGGER AS $$
BEGIN
  PERFORM pg_notify(
    'organization_changes',
    json_build_object(
      'streamId', core.current_stream_id(),
      'organizationId', COALESCE(NEW.organization_id, OLD.organization_id),
      'schema', TG_TABLE_SCHEMA,
      'table', TG_TABLE_NAME
    )::text
  );

RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER notify_organization_changes
AFTER INSERT OR UPDATE OR DELETE ON billing.clients FOR EACH ROW
EXECUTE FUNCTION core.notify_organization_changes ();
