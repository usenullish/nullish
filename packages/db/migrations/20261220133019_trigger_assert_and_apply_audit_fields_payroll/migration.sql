-- Optimistic locking with version, and updated_at set on every update of the payroll tables and
-- the wage types template, like the other tables with audit fields.
DO $$
DECLARE
qualified_table text;
BEGIN
  FOREACH qualified_table IN ARRAY ARRAY['payroll.employees', 'payroll.bank_relations', 'payroll.employments', 'payroll.working_schedules', 'payroll.positions', 'payroll.wage_types', 'payroll.wages', 'payroll.system_wage_types', 'payroll.wage_type_contributions', 'payroll.organization_contribution_rates', 'payroll.statutory_admin_cost_rates', 'payroll.employment_contributions', 'payroll.exemption_waivers', 'payroll.salary_certificates', 'payroll.salary_certificate_attributes', 'payroll.individual_contribution_amounts', 'core.payroll_settings', 'templates.wage_types', 'templates.wage_type_ledger_accounts', 'templates.wage_type_contributions', 'payroll.batches', 'payroll.payslips', 'payroll.lines', 'payroll.statutory_contributions', 'payroll.organization_contributions', 'payroll.individual_contributions', 'payroll.statutory_admin_costs', 'payroll.batch_journal_entries', 'payroll.payslip_journal_entries', 'payroll.batch_exchange_rates']
  LOOP
    EXECUTE format(
      'CREATE TRIGGER assert_and_apply_audit_fields_on_update BEFORE UPDATE ON %s FOR EACH ROW EXECUTE FUNCTION core.assert_and_apply_audit_fields();',
      qualified_table
    );
END LOOP;
END;
$$;
