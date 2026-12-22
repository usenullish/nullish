-- The currencies no longer have audit fields. The trigger reads
-- version and sets updated_at, so without these columns it would make every update fail.
DROP TRIGGER assert_and_apply_audit_fields_on_update ON core.currencies;
