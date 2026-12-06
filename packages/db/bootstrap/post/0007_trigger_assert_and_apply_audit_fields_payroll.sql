-- Optimistic locking with version, and updated_at set on every update of the payroll tables and
-- the wage types template, like the other tables with audit fields.
DO $$
DECLARE
qualified_table text;
BEGIN
  FOREACH qualified_table IN ARRAY ARRAY['payroll.employees', 'payroll.employments', 'payroll.wage_types', 'payroll.wages', 'payroll.system_wage_types', 'payroll.wage_type_contributions', 'payroll.contribution_rates', 'payroll.employment_contributions', 'core.payroll_settings', 'templates.wage_types', 'templates.wage_type_ledger_accounts', 'templates.wage_type_contributions', 'payroll.payslips', 'payroll.lines', 'payroll.statutory_contributions', 'payroll.contributions', 'templates.wage_types', 'templates.wage_type_ledger_accounts', 'templates.wage_type_contributions']
  LOOP
    EXECUTE format(
      'CREATE TRIGGER assert_and_apply_audit_fields_on_update BEFORE UPDATE ON %s FOR EACH ROW EXECUTE FUNCTION core.assert_and_apply_audit_fields();',
      qualified_table
    );
END LOOP;
END;
$$;
