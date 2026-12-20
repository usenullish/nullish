-- An individual contribution amount cannot change once calculated contributions of payslips use it,
-- drafts or issued, since their amounts were computed with it (see
-- compute_individual_contributions_amount). A new amount is added instead, after the end of the
-- previous one. For the same reason, its dates must keep overlapping these payslips.
CREATE OR REPLACE FUNCTION payroll.check_individual_contribution_amounts_no_payslip () RETURNS TRIGGER AS $$
BEGIN
  IF (NEW.amount != OLD.amount OR NEW.periodicity != OLD.periodicity)
     AND EXISTS (
       SELECT 1
       FROM payroll.individual_contributions c
       WHERE c.individual_contribution_amount_id = OLD.id
         AND c.amount_method = 'calculated'
     )
  THEN
    RAISE EXCEPTION 'The amount % cannot be changed while payslips use it', OLD.id
      USING ERRCODE = 'R0001';
  END IF;

  IF (NEW.start_on, NEW.end_on) IS DISTINCT FROM (OLD.start_on, OLD.end_on)
     AND EXISTS (
       SELECT 1
       FROM payroll.individual_contributions c
                JOIN payroll.payslips p ON p.id = c.payslip_id
       WHERE c.individual_contribution_amount_id = OLD.id
         AND c.amount_method = 'calculated'
         AND (p.end_on < NEW.start_on OR p.start_on > COALESCE(NEW.end_on, 'infinity'))
     )
  THEN
    RAISE EXCEPTION 'The dates of the amount % must overlap the payslips which use it', OLD.id
      USING ERRCODE = 'R0001';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_individual_contribution_amounts_no_payslip
BEFORE UPDATE ON payroll.individual_contribution_amounts FOR EACH ROW
EXECUTE FUNCTION payroll.check_individual_contribution_amounts_no_payslip ();
