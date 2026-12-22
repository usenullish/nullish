-- Optimistic locking with version, and updated_at set on every update of the recurrences of the wage
-- types and of their template, like the other tables with audit fields.
CREATE TRIGGER assert_and_apply_audit_fields_on_update
BEFORE UPDATE ON payroll.wage_type_recurrences FOR EACH ROW
EXECUTE FUNCTION core.assert_and_apply_audit_fields ();

CREATE TRIGGER assert_and_apply_audit_fields_on_update
BEFORE UPDATE ON templates.wage_type_recurrences FOR EACH ROW
EXECUTE FUNCTION core.assert_and_apply_audit_fields ();
