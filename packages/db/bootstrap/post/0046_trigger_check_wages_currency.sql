-- The wages of an employment that fall in the same month share one currency, since a payslip covers a
-- month and has a single currency, e.g. a CHF salary and a CHF child allowance. The currency can
-- change from one month to the next, e.g. CHF until 30 June and EUR from 1 July, but not within a
-- month, e.g. CHF until 15 March and EUR from 16 March. A wage must also be in the currency of the payslips of the
-- employment that cover its dates (see check_payslips_wages_currency).
CREATE OR REPLACE FUNCTION payroll.check_wages_currency () RETURNS TRIGGER AS $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM payroll.wages w
    WHERE w.employment_id = NEW.employment_id
      AND w.id != NEW.id
      AND w.currency != NEW.currency
      AND date_trunc('month', w.start_on) <= COALESCE(NEW.end_on, 'infinity')
      AND date_trunc('month', NEW.start_on) <= COALESCE(w.end_on, 'infinity')
  ) THEN
    RAISE EXCEPTION 'The wage % must be in the currency of the other wages of its employment in the same months', NEW.id
      USING ERRCODE = 'R0001';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM payroll.payslips p
    WHERE p.employment_id = NEW.employment_id
      AND p.currency != NEW.currency
      AND p.start_on <= COALESCE(NEW.end_on, 'infinity')
      AND NEW.start_on <= p.end_on
  ) THEN
    RAISE EXCEPTION 'The wage % must be in the currency of the payslips of its employment over the same dates', NEW.id
      USING ERRCODE = 'R0001';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_wages_currency
BEFORE INSERT OR UPDATE ON payroll.wages FOR EACH ROW
EXECUTE FUNCTION payroll.check_wages_currency ();
