-- An employment cannot become exempt from the statutory contributions, or stop being exempt, once it has
-- payslips, drafts or issued: they were calculated with it, and the next payslips read it again for
-- the salary paid so far in the year, e.g. for the yearly maximum of the ALV.
CREATE OR REPLACE FUNCTION payroll.check_employments_exempt_no_payslip () RETURNS TRIGGER AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM payroll.payslips WHERE employment_id = OLD.id) THEN
    RAISE EXCEPTION 'The exemption from the statutory contributions of the employment % cannot be changed once it has payslips', OLD.id
      USING ERRCODE = 'R0001';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_employments_exempt_no_payslip
BEFORE UPDATE OF statutory_contributions_exempt ON payroll.employments FOR EACH ROW WHEN (
  OLD.statutory_contributions_exempt IS DISTINCT FROM NEW.statutory_contributions_exempt
)
EXECUTE FUNCTION payroll.check_employments_exempt_no_payslip ();
