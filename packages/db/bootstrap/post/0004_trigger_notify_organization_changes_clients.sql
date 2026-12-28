-- Notifies the server when the clients of an organization change.
CREATE TRIGGER notify_organization_changes
AFTER INSERT OR UPDATE OR DELETE ON billing.clients FOR EACH ROW
EXECUTE FUNCTION core.notify_organization_changes ();
