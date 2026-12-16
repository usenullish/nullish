-- An individual contribution amount is in the currency of the payslips of its employment that cover
-- its dates, since they are calculated from it. The other way around, see
-- check_payslips_individual_contribution_amounts_currency.
CREATE OR REPLACE FUNCTION payroll.check_individual_contribution_amounts_currency () RETURNS TRIGGER AS $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM payroll.payslips p
    WHERE p.employment_id = NEW.employment_id
      AND p.currency != NEW.currency
      AND p.start_on <= COALESCE(NEW.end_on, 'infinity')
      AND NEW.start_on <= p.end_on
  ) THEN
    RAISE EXCEPTION 'The amount % must be in the currency of the payslips of its employment over the same dates', NEW.id
      USING ERRCODE = 'R0001';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_individual_contribution_amounts_currency
BEFORE INSERT OR UPDATE ON payroll.individual_contribution_amounts FOR EACH ROW
EXECUTE FUNCTION payroll.check_individual_contribution_amounts_currency ();
