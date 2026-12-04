-- Records every insert, update and delete of the employees and their employments in the audit
-- logs, like the other business tables. It keeps the history of a person's data, e.g. their past
-- civil statuses.
DO $$
DECLARE
qualified_table text;
BEGIN
  FOREACH qualified_table IN ARRAY ARRAY['payroll.employees', 'payroll.employments']
  LOOP
    EXECUTE format(
      'CREATE TRIGGER audit_log_trigger AFTER INSERT OR UPDATE OR DELETE ON %s FOR EACH ROW EXECUTE FUNCTION audit.log_changes();',
      qualified_table
    );
END LOOP;
END;
$$;
