-- Records every insert, update and delete of the contacts of an organization in the audit logs, like
-- the other business tables.
CREATE TRIGGER audit_log_trigger
AFTER INSERT OR UPDATE OR DELETE ON core.contacts FOR EACH ROW
EXECUTE FUNCTION audit.log_changes ();
