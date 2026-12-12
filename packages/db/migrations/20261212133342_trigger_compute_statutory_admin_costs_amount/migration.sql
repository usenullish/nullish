 -- The admin costs of a payslip are always computed, whatever the caller sets: the base, the
-- statutory contributions of the payslip, × the rate (a percentage), rounded with
-- round_payslip_amount.
CREATE OR REPLACE FUNCTION payroll.compute_statutory_admin_costs_amount () RETURNS TRIGGER AS $$
DECLARE
v_rate numeric;
BEGIN
SELECT r.rate INTO v_rate
FROM payroll.statutory_admin_cost_rates r
WHERE r.id = NEW.statutory_admin_cost_rate_id;

IF v_rate IS NULL THEN
    RAISE EXCEPTION 'Admin cost rate % not found', NEW.statutory_admin_cost_rate_id;
END IF;

  NEW.amount := payroll.round_payslip_amount(NEW.payslip_id, NEW.base * v_rate / 100);

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER compute_statutory_admin_costs_amount
BEFORE INSERT OR UPDATE ON payroll.statutory_admin_costs FOR EACH ROW
EXECUTE FUNCTION payroll.compute_statutory_admin_costs_amount ();
