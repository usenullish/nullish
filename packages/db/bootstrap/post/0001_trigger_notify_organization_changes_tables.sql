-- Notifies the server when the contacts, invoices, bank movements or journal of an organization change.
CREATE TRIGGER notify_organization_changes
AFTER INSERT OR UPDATE OR DELETE ON billing.contacts FOR EACH ROW
EXECUTE FUNCTION core.notify_organization_changes ();

CREATE TRIGGER notify_organization_changes
AFTER INSERT OR UPDATE OR DELETE ON billing.invoices FOR EACH ROW
EXECUTE FUNCTION core.notify_organization_changes ();

CREATE TRIGGER notify_organization_changes
AFTER INSERT OR UPDATE OR DELETE ON billing.lines FOR EACH ROW
EXECUTE FUNCTION core.notify_organization_changes ();

CREATE TRIGGER notify_organization_changes
AFTER INSERT OR UPDATE OR DELETE ON banking.movements FOR EACH ROW
EXECUTE FUNCTION core.notify_organization_changes ();

CREATE TRIGGER notify_organization_changes
AFTER INSERT OR UPDATE OR DELETE ON ledger.journal_entries FOR EACH ROW
EXECUTE FUNCTION core.notify_organization_changes ();
