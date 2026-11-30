-- Optimistic locking with version, and updated_at set on every update of the billing settings of the
-- clients, like the other tables with audit fields.
CREATE TRIGGER assert_and_apply_audit_fields_on_update
BEFORE UPDATE ON billing.client_billing_settings FOR EACH ROW
EXECUTE FUNCTION core.assert_and_apply_audit_fields ();
