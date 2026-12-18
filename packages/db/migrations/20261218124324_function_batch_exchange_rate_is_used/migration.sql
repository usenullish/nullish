-- A payslip uses the exchange rate of its currency, e.g. EUR for a salary in EUR. Every payslip also
-- uses the rate of the currency of the rates set by law, e.g. CHF for the maximum salary of the ALV in
-- an organization in EUR, whatever the currency of the payslip.
--
-- The batch is joined because its rates are also deleted with it, when it no longer exists.
--
-- In other words: does this batch still have a payslip that needs this currency's rate?
CREATE OR REPLACE FUNCTION payroll.batch_exchange_rate_is_used (p_batch_id uuid, p_currency text) RETURNS boolean AS $$
  SELECT EXISTS (
    SELECT 1
    FROM payroll.payslips p
    JOIN payroll.batches b ON b.id = p.batch_id
    WHERE b.id = p_batch_id
      AND (
        p.currency = p_currency
        OR p_currency IN (SELECT currency FROM payroll.statutory_contribution_rates)
      )
  );
$$ LANGUAGE sql STABLE;
