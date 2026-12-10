-- The amount of a contribution of a payslip at a rate of the organization is always computed,
-- whatever the caller sets: the base × the rate (a percentage), rounded with round_payslip_amount.
CREATE OR REPLACE FUNCTION payroll.compute_organization_contributions_amount () RETURNS TRIGGER AS $$
DECLARE
v_rate numeric;
BEGIN
SELECT r.rate INTO v_rate
FROM payroll.organization_contribution_rates r
WHERE r.id = NEW.organization_contribution_rate_id;

IF v_rate IS NULL THEN
    RAISE EXCEPTION 'Contribution rate % not found', NEW.organization_contribution_rate_id;
END IF;

  NEW.amount := payroll.round_payslip_amount(NEW.payslip_id, NEW.base * v_rate / 100);

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER compute_organization_contributions_amount
BEFORE INSERT OR UPDATE ON payroll.organization_contributions FOR EACH ROW
EXECUTE FUNCTION payroll.compute_organization_contributions_amount ();
