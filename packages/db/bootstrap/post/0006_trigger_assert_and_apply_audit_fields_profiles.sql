-- Optimistic locking with version, and updated_at set on every update of the profiles, their settings
-- and their accounts, like the other tables with audit fields.
CREATE TRIGGER assert_and_apply_audit_fields_on_update
BEFORE UPDATE ON billing.profiles FOR EACH ROW
EXECUTE FUNCTION core.assert_and_apply_audit_fields ();

CREATE TRIGGER assert_and_apply_audit_fields_on_update
BEFORE UPDATE ON billing.profile_settings FOR EACH ROW
EXECUTE FUNCTION core.assert_and_apply_audit_fields ();

CREATE TRIGGER assert_and_apply_audit_fields_on_update
BEFORE UPDATE ON billing.profile_accounts FOR EACH ROW
EXECUTE FUNCTION core.assert_and_apply_audit_fields ();
