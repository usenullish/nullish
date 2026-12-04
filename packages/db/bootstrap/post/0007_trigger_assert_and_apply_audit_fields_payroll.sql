-- Optimistic locking with version, and updated_at set on every update of the employees and their
-- employments, like the other tables with audit fields.
DO $$
DECLARE
qualified_table text;
BEGIN
  FOREACH qualified_table IN ARRAY ARRAY['payroll.employees', 'payroll.employments']
  LOOP
    EXECUTE format(
      'CREATE TRIGGER assert_and_apply_audit_fields_on_update BEFORE UPDATE ON %s FOR EACH ROW EXECUTE FUNCTION core.assert_and_apply_audit_fields();',
      qualified_table
    );
END LOOP;
END;
$$;
