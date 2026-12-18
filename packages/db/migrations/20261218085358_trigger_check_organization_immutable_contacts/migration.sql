-- A contact of an organization can never be moved to a different organization once created.
CREATE TRIGGER enforce_organization_immutable
BEFORE UPDATE ON core.contacts FOR EACH ROW
EXECUTE FUNCTION core.check_organization_immutable ();
