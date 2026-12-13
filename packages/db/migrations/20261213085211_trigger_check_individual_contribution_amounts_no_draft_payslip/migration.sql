-- An individual contribution amount cannot change while calculated contributions of draft payslips
-- use it, since their amounts were computed with it (see compute_individual_contributions_amount).
-- The drafts are issued or deleted first.
CREATE OR REPLACE FUNCTION payroll.check_individual_contribution_amounts_no_draft_payslip () RETURNS TRIGGER AS $$
BEGIN
  IF (NEW.amount != OLD.amount OR NEW.periodicity != OLD.periodicity)
     AND EXISTS (
       SELECT 1
       FROM payroll.individual_contributions c
                JOIN payroll.payslips p ON p.id = c.payslip_id
       WHERE c.individual_contribution_amount_id = OLD.id
         AND c.amount_method = 'calculated'
         AND p.status = 'draft'
     )
  THEN
    RAISE EXCEPTION 'The amount % cannot be changed while draft payslips use it', OLD.id
      USING ERRCODE = 'R0001';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_individual_contribution_amounts_no_draft_payslip
BEFORE UPDATE ON payroll.individual_contribution_amounts FOR EACH ROW
EXECUTE FUNCTION payroll.check_individual_contribution_amounts_no_draft_payslip ();
