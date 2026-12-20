-- Records every insert, update and delete of the payroll tables in the audit logs, like the other
-- business tables. It keeps the history of a person's data, e.g. their past civil statuses, and of
-- the wage types, which must stay traceable for five years (Swissdec ELM, Kap. 5.1.3).
DO $$
DECLARE
qualified_table text;
BEGIN
  FOREACH qualified_table IN ARRAY ARRAY['payroll.employees', 'payroll.bank_relations', 'payroll.employments', 'payroll.working_schedules', 'payroll.positions', 'payroll.wage_types', 'payroll.wages', 'payroll.system_wage_types', 'payroll.wage_type_contributions', 'payroll.organization_contribution_rates', 'payroll.statutory_admin_cost_rates', 'payroll.employment_contributions', 'payroll.exemption_waivers', 'payroll.salary_certificates', 'payroll.salary_certificate_attributes', 'payroll.individual_contribution_amounts', 'core.payroll_settings', 'payroll.batches', 'payroll.payslips', 'payroll.lines', 'payroll.statutory_contributions', 'payroll.organization_contributions', 'payroll.individual_contributions', 'payroll.statutory_admin_costs', 'payroll.batch_journal_entries', 'payroll.payslip_journal_entries', 'payroll.batch_exchange_rates']
  LOOP
    EXECUTE format(
      'CREATE TRIGGER audit_log_trigger AFTER INSERT OR UPDATE OR DELETE ON %s FOR EACH ROW EXECUTE FUNCTION audit.log_changes();',
      qualified_table
    );
END LOOP;
END;
$$;
