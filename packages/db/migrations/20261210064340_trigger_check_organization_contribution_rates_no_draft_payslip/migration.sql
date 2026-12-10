-- The rate of an organization cannot change while contributions of draft payslips use it, since
-- their amounts were computed with it (see compute_organization_contributions_amount). The drafts
-- are issued or deleted first.
CREATE OR REPLACE FUNCTION payroll.check_organization_contribution_rates_no_draft_payslip () RETURNS TRIGGER AS $$
BEGIN
  IF NEW.rate != OLD.rate
     AND EXISTS (
       SELECT 1
       FROM payroll.organization_contributions c
                JOIN payroll.payslips p ON p.id = c.payslip_id
       WHERE c.organization_contribution_rate_id = OLD.id
         AND p.status = 'draft'
     )
  THEN
    RAISE EXCEPTION 'The rate % cannot be changed while draft payslips use it', OLD.id
      USING ERRCODE = 'R0001';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_organization_contribution_rates_no_draft_payslip
BEFORE UPDATE ON payroll.organization_contribution_rates FOR EACH ROW
EXECUTE FUNCTION payroll.check_organization_contribution_rates_no_draft_payslip ();
