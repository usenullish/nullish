-- An admin cost rate cannot change while admin costs of draft payslips use it, since their amounts
-- were computed with it (see compute_statutory_admin_costs_amount). The drafts are issued or
-- deleted first.
CREATE OR REPLACE FUNCTION payroll.check_statutory_admin_cost_rates_no_draft_payslip () RETURNS TRIGGER AS $$
BEGIN
  IF NEW.rate != OLD.rate
     AND EXISTS (
       SELECT 1
       FROM payroll.statutory_admin_costs c
                JOIN payroll.payslips p ON p.id = c.payslip_id
       WHERE c.statutory_admin_cost_rate_id = OLD.id
         AND p.status = 'draft'
     )
  THEN
    RAISE EXCEPTION 'The admin cost rate % cannot be changed while draft payslips use it', OLD.id
      USING ERRCODE = 'R0001';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_statutory_admin_cost_rates_no_draft_payslip
BEFORE UPDATE ON payroll.statutory_admin_cost_rates FOR EACH ROW
EXECUTE FUNCTION payroll.check_statutory_admin_cost_rates_no_draft_payslip ();
