-- The amount of a line of a payslip is always computed, whatever the caller sets: the quantity × the
-- unit price, rounded with round_payslip_amount.
CREATE OR REPLACE FUNCTION payroll.compute_lines_amount () RETURNS TRIGGER AS $$
BEGIN
  NEW.amount := payroll.round_payslip_amount(NEW.payslip_id, NEW.quantity * NEW.unit_price);

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER compute_lines_amount
BEFORE INSERT OR UPDATE ON payroll.lines FOR EACH ROW
EXECUTE FUNCTION payroll.compute_lines_amount ();
