-- Records every insert, update and delete of the recurrences of the wage types in the audit logs, like
-- the other business tables.
CREATE TRIGGER audit_log_trigger
AFTER INSERT OR UPDATE OR DELETE ON payroll.wage_type_recurrences FOR EACH ROW
EXECUTE FUNCTION audit.log_changes ();
