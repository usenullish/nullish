-- The amount of a calculated individual contribution of a payslip is always computed, whatever the
-- caller sets: the monthly amount, or the yearly amount divided by 12, rounded with
-- round_payslip_amount.
--
-- A manual amount, e.g. a correction of a previous month (BVG-Korrektur), is
-- kept as entered.
CREATE OR REPLACE FUNCTION payroll.compute_individual_contributions_amount () RETURNS TRIGGER AS $$
DECLARE
v_amount bigint;
v_periodicity payroll.contribution_periodicity;
BEGIN
  IF NEW.amount_method = 'manual' THEN
    RETURN NEW;
  END IF;

SELECT a.amount, a.periodicity INTO v_amount, v_periodicity
FROM payroll.individual_contribution_amounts a
WHERE a.id = NEW.individual_contribution_amount_id;

IF v_amount IS NULL THEN
    RAISE EXCEPTION 'Individual contribution amount % not found', NEW.individual_contribution_amount_id;
END IF;

  IF v_periodicity = 'yearly' THEN
    NEW.amount := payroll.round_payslip_amount(NEW.payslip_id, v_amount::numeric / 12);
  ELSE
    NEW.amount := payroll.round_payslip_amount(NEW.payslip_id, v_amount::numeric);
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER compute_individual_contributions_amount
BEFORE INSERT OR UPDATE ON payroll.individual_contributions FOR EACH ROW
EXECUTE FUNCTION payroll.compute_individual_contributions_amount ();
