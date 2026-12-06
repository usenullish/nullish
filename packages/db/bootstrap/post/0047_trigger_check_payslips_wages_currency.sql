-- A payslip is in the currency of the wages of its employment that overlap its period, since it is
-- calculated from them. A payslip whose period has no wages, e.g. a bonus paid after the exit, has
-- nothing to match. The other way around, see check_wages_currency.
CREATE OR REPLACE FUNCTION payroll.check_payslips_wages_currency () RETURNS TRIGGER AS $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM payroll.wages w
    WHERE w.employment_id = NEW.employment_id
      AND w.currency != NEW.currency
      AND daterange(w.start_on, w.end_on, '[]') && daterange(NEW.start_on, NEW.end_on, '[]')
  ) THEN
    RAISE EXCEPTION 'The payslip % must be in the currency of the wages of its employment over its period', NEW.id
      USING ERRCODE = 'R0001';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_payslips_wages_currency
BEFORE INSERT OR UPDATE ON payroll.payslips FOR EACH ROW
EXECUTE FUNCTION payroll.check_payslips_wages_currency ();
