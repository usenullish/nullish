-- An admin cost rate cannot change once admin costs of payslips use it, drafts or issued, since their
-- amounts were computed with it (see compute_statutory_admin_costs_amount). A new rate is added
-- instead, after the end of the previous one. For the same reason, its dates must keep covering these
-- payslips: a payslip uses the rate valid on its last day (see
-- check_organization_contribution_rates_no_payslip).
CREATE OR REPLACE FUNCTION payroll.check_statutory_admin_cost_rates_no_payslip () RETURNS TRIGGER AS $$
BEGIN
  IF NEW.rate != OLD.rate
     AND EXISTS (
       SELECT 1
       FROM payroll.statutory_admin_costs c
       WHERE c.statutory_admin_cost_rate_id = OLD.id
     )
  THEN
    RAISE EXCEPTION 'The admin cost rate % cannot be changed while payslips use it', OLD.id
      USING ERRCODE = 'R0001';
  END IF;

  IF (NEW.start_on, NEW.end_on) IS DISTINCT FROM (OLD.start_on, OLD.end_on)
     AND EXISTS (
       SELECT 1
       FROM payroll.statutory_admin_costs c
                JOIN payroll.payslips p ON p.id = c.payslip_id
       WHERE c.statutory_admin_cost_rate_id = OLD.id
         AND (p.end_on < NEW.start_on OR p.end_on > COALESCE(NEW.end_on, 'infinity'))
     )
  THEN
    RAISE EXCEPTION 'The dates of the admin cost rate % must cover the payslips which use it', OLD.id
      USING ERRCODE = 'R0001';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_statutory_admin_cost_rates_no_payslip
BEFORE UPDATE ON payroll.statutory_admin_cost_rates FOR EACH ROW
EXECUTE FUNCTION payroll.check_statutory_admin_cost_rates_no_payslip ();
