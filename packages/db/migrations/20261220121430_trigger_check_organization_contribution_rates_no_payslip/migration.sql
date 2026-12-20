-- The rate of an organization cannot change once contributions of payslips use it, drafts or issued,
-- since their amounts were computed with it (see compute_organization_contributions_amount). A new
-- rate is added instead, after the end of the previous one. For the same reason, its dates must keep
-- covering these payslips: a payslip uses the rate valid on its last day. E.g. a rate used by the
-- payslip of January 2026 cannot end on the 31st of December 2025, but can on the 31st of January.
-- Nor can its contribution change, since the payslips read it from the rate, e.g. BU into NBU, or its
-- code, since the yearly totals of the employments are kept per code, e.g. KTG A1 renamed A2 in July
-- would be declared as two contracts.
CREATE OR REPLACE FUNCTION payroll.check_organization_contribution_rates_no_payslip () RETURNS TRIGGER AS $$
BEGIN
  IF (NEW.contribution, NEW.code, NEW.rate) IS DISTINCT FROM (OLD.contribution, OLD.code, OLD.rate)
     AND EXISTS (
       SELECT 1
       FROM payroll.organization_contributions c
       WHERE c.organization_contribution_rate_id = OLD.id
     )
  THEN
    RAISE EXCEPTION 'The contribution, the code and the percentage of the rate % cannot be changed while payslips use it', OLD.id
      USING ERRCODE = 'R0001';
  END IF;

  IF (NEW.start_on, NEW.end_on) IS DISTINCT FROM (OLD.start_on, OLD.end_on)
     AND EXISTS (
       SELECT 1
       FROM payroll.organization_contributions c
                JOIN payroll.payslips p ON p.id = c.payslip_id
       WHERE c.organization_contribution_rate_id = OLD.id
         AND (p.end_on < NEW.start_on OR p.end_on > COALESCE(NEW.end_on, 'infinity'))
     )
  THEN
    RAISE EXCEPTION 'The dates of the rate % must cover the payslips which use it', OLD.id
      USING ERRCODE = 'R0001';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_organization_contribution_rates_no_payslip
BEFORE UPDATE ON payroll.organization_contribution_rates FOR EACH ROW
EXECUTE FUNCTION payroll.check_organization_contribution_rates_no_payslip ();
