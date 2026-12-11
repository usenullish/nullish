-- A payslip is in the currency of the individual contribution amounts of its employment that overlap
-- its period, since it is calculated from them. The other way around, see
-- check_individual_contribution_amounts_currency.
CREATE OR REPLACE FUNCTION payroll.check_payslips_individual_contribution_amounts_currency () RETURNS TRIGGER AS $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM payroll.individual_contribution_amounts a
    WHERE a.employment_id = NEW.employment_id
      AND a.currency != NEW.currency
      AND a.start_on <= NEW.end_on
      AND NEW.start_on <= COALESCE(a.end_on, 'infinity')
  ) THEN
    RAISE EXCEPTION 'The payslip % must be in the currency of the individual contribution amounts of its employment over its period', NEW.id
      USING ERRCODE = 'R0001';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_payslips_individual_contribution_amounts_currency
BEFORE INSERT OR UPDATE ON payroll.payslips FOR EACH ROW
EXECUTE FUNCTION payroll.check_payslips_individual_contribution_amounts_currency ();
