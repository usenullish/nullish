-- The rounding of the payroll settings cannot change while the organization has draft payslips,
-- since their amounts were rounded with it (see round_payslip_amount). The drafts are issued or
-- deleted first. Issued payslips keep the amounts they were issued with.
CREATE OR REPLACE FUNCTION core.check_payroll_settings_no_draft_payslip () RETURNS TRIGGER AS $$
BEGIN
  IF NEW.rounding != OLD.rounding
     AND EXISTS (
       SELECT 1
       FROM payroll.payslips
       WHERE organization_id = OLD.organization_id
         AND status = 'draft'
     )
  THEN
    RAISE EXCEPTION 'The rounding cannot be changed while the organization has draft payslips'
      USING ERRCODE = 'R0001';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_payroll_settings_no_draft_payslip
BEFORE UPDATE ON core.payroll_settings FOR EACH ROW
EXECUTE FUNCTION core.check_payroll_settings_no_draft_payslip ();
