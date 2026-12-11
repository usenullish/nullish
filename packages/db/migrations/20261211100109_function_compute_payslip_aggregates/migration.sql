-- Computes the aggregates of a payslip: the gross is the sum of its lines, and the amount to pay is
-- the gross minus the contributions paid by the employee.
--
-- ⚠️ SECURITY DEFINER: this function runs with full database rights, not the user's, because
-- users can only read payroll.payslip_aggregates.
CREATE OR REPLACE FUNCTION payroll.compute_payslip_aggregates (p_payslip_id uuid) RETURNS void AS $$
DECLARE
v_gross bigint;
v_employee_contributions bigint;
BEGIN
  -- Locks the aggregates first: two transactions changing the rows of the same payslip would
  -- otherwise each sum without the uncommitted rows of the other, and the last one would write a
  -- stale total. The sums below only run once the other has committed, and see its rows.
  PERFORM 1 FROM payroll.payslip_aggregates WHERE payslip_id = p_payslip_id FOR UPDATE;

  SELECT COALESCE(sum(amount), 0) INTO v_gross
  FROM payroll.lines
  WHERE payslip_id = p_payslip_id;

  SELECT COALESCE(sum(amount), 0) INTO v_employee_contributions
  FROM (
    SELECT amount FROM payroll.statutory_contributions
    WHERE payslip_id = p_payslip_id AND payer = 'employee'
    UNION ALL
    SELECT amount FROM payroll.organization_contributions
    WHERE payslip_id = p_payslip_id AND payer = 'employee'
    UNION ALL
    SELECT amount FROM payroll.individual_contributions
    WHERE payslip_id = p_payslip_id AND payer = 'employee'
  ) AS employee_contributions;

  UPDATE payroll.payslip_aggregates
  SET gross_amount = v_gross, to_pay_amount = v_gross - v_employee_contributions
  WHERE payslip_id = p_payslip_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER
SET
  search_path = '';
