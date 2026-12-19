-- Issuing a payslip adds its bases and amounts to the yearly totals of its employment, one per
-- contribution and code, converted to the base currency.
--
-- Nothing is ever subtracted: an issued payslip cannot be changed, deleted or issued again.
--
-- The employee and the employer have a row each with the same base: the base counts once, their
-- amounts are added together.
--
-- ⚠️ SECURITY DEFINER: this function runs with full database rights, not the user's, because
-- users can only read payroll.employment_aggregates.
CREATE OR REPLACE FUNCTION payroll.add_payslip_to_employment_aggregates () RETURNS TRIGGER AS $$
DECLARE
  v_retires_on date;
BEGIN
  -- When the employee retires, calculated as in the view payroll.employee_ages
  SELECT min(e.born_on + make_interval(months => a.retirement_age_months))
  INTO v_retires_on
  FROM payroll.employments m
  JOIN payroll.employees e ON e.id = m.employee_id
  JOIN payroll.statutory_ages a ON a.legal_sex = e.legal_sex
    AND (e.born_on + make_interval(months => a.retirement_age_months / 12 * 12))::date
      BETWEEN a.start_on AND coalesce(a.end_on, 'infinity')
  WHERE m.id = NEW.employment_id;

  -- No retirement age matches, e.g. a birth date entered as 1880 instead of 1980
  IF v_retires_on IS NULL THEN
    RAISE EXCEPTION 'Retirement date not found for the employee of payslip %', NEW.id;
  END IF;

  INSERT INTO payroll.employment_aggregates AS aggregates (
    organization_id, employment_id, year, after_retirement, contribution, code, base, amount
  )
  SELECT
    NEW.organization_id,
    NEW.employment_id,
    extract(YEAR FROM NEW.start_on),
    NEW.end_on >= date_trunc('month', v_retires_on) + interval '1 month',
    contributions.contribution::payroll.employment_aggregate_contribution,
    contributions.code,
    sum(round(contributions.base * NEW.exchange_rate * power(10::numeric, bc.decimals - c.decimals))),
    sum(round(contributions.amount * NEW.exchange_rate * power(10::numeric, bc.decimals - c.decimals)))
  FROM (
    SELECT
      r.contribution::text AS contribution,
      NULL::text AS code,
      max(s.base) AS base,
      sum(s.amount) AS amount
    FROM payroll.statutory_contributions s
    JOIN payroll.statutory_contribution_rates r ON r.id = s.statutory_contribution_rate_id
    WHERE s.payslip_id = NEW.id
    GROUP BY r.id
    UNION ALL
    SELECT
      r.contribution::text AS contribution,
      r.code,
      max(o.base) AS base,
      sum(o.amount) AS amount
    FROM payroll.organization_contributions o
    JOIN payroll.organization_contribution_rates r ON r.id = o.organization_contribution_rate_id
    WHERE o.payslip_id = NEW.id
    GROUP BY r.id
  ) AS contributions
  JOIN core.accounting_settings a ON a.organization_id = NEW.organization_id
  JOIN core.currencies bc ON bc.code = a.base_currency
  JOIN core.currencies c ON c.code = NEW.currency
  GROUP BY contributions.contribution, contributions.code
  ON CONFLICT (employment_id, year, after_retirement, contribution, code)
  DO UPDATE SET
    base = aggregates.base + EXCLUDED.base,
    amount = aggregates.amount + EXCLUDED.amount;

  RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER
SET
  search_path = '';

CREATE TRIGGER add_payslip_to_employment_aggregates_after_payslip_issued
AFTER UPDATE OF status ON payroll.payslips FOR EACH ROW WHEN (
  OLD.status IS DISTINCT FROM NEW.status
  AND NEW.status = 'issued'
)
EXECUTE FUNCTION payroll.add_payslip_to_employment_aggregates ();
