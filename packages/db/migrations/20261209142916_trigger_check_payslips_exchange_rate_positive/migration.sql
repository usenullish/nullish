-- The exchange rate of a payslip must be positive, like the invoices
-- (check_invoices_exchange_rate_positive).
CREATE OR REPLACE FUNCTION payroll.check_payslips_exchange_rate_positive () RETURNS TRIGGER AS $$
BEGIN
  IF NEW.exchange_rate IS NULL OR NEW.exchange_rate <= 0 THEN
    RAISE EXCEPTION 'exchange_rate must be greater than 0 (payslip ID: %, rate: %)', NEW.id, NEW.exchange_rate;
END IF;

RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_payslips_exchange_rate_positive
BEFORE INSERT OR UPDATE ON payroll.payslips FOR EACH ROW
EXECUTE FUNCTION payroll.check_payslips_exchange_rate_positive ();
