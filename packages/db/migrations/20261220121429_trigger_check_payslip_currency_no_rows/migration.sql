-- The currency of a draft payslip cannot change once it has lines, contributions or admin costs, since
-- their amounts were rounded in it (see round_payslip_amount). They are deleted first.
CREATE OR REPLACE FUNCTION payroll.check_payslip_currency_no_rows () RETURNS TRIGGER AS $$
BEGIN
  IF NEW.currency != OLD.currency
     AND (
       EXISTS (SELECT 1 FROM payroll.lines WHERE payslip_id = OLD.id)
       OR EXISTS (SELECT 1 FROM payroll.statutory_contributions WHERE payslip_id = OLD.id)
       OR EXISTS (SELECT 1 FROM payroll.organization_contributions WHERE payslip_id = OLD.id)
       OR EXISTS (SELECT 1 FROM payroll.individual_contributions WHERE payslip_id = OLD.id)
       OR EXISTS (SELECT 1 FROM payroll.statutory_admin_costs WHERE payslip_id = OLD.id)
     )
  THEN
    RAISE EXCEPTION 'The currency of the payslip % cannot be changed once it has lines, contributions or admin costs', OLD.id
      USING ERRCODE = 'R0001';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_payslip_currency_no_rows
BEFORE UPDATE ON payroll.payslips FOR EACH ROW
EXECUTE FUNCTION payroll.check_payslip_currency_no_rows ();
