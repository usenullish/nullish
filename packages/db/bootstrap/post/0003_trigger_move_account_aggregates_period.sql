-- A journal entry dated in another period takes its postings with it: they are subtracted from the
-- totals of their accounts in the previous period, and added to those in the new one. A new date
-- within the same period changes nothing.
--
-- ⚠️ SECURITY DEFINER: this function runs with full database rights, not the user's, because
-- users can only read ledger.account_aggregates.
CREATE OR REPLACE FUNCTION ledger.move_account_aggregates_period () RETURNS TRIGGER AS $$
DECLARE
  v_old_period_id uuid;
  v_new_period_id uuid;
BEGIN
  SELECT id INTO v_old_period_id
  FROM ledger.periods
  WHERE organization_id = OLD.organization_id
    AND OLD.valid_on BETWEEN start_on AND end_on;

  SELECT id INTO v_new_period_id
  FROM ledger.periods
  WHERE organization_id = NEW.organization_id
    AND NEW.valid_on BETWEEN start_on AND end_on;

  IF v_old_period_id IS NOT DISTINCT FROM v_new_period_id THEN
    RETURN NULL;
  END IF;

  INSERT INTO ledger.account_aggregates AS aggregates (
    organization_id, account_id, period_id, total_debit, total_credit
  )
  SELECT
    NEW.organization_id,
    totals.account_id,
    moves.period_id,
    moves.sign * totals.debit,
    moves.sign * totals.credit
  FROM (
    SELECT
      p.account_id,
      sum(round(p.debit * p.exchange_rate * power(10::numeric, bc.decimals - c.decimals))) AS debit,
      sum(round(p.credit * p.exchange_rate * power(10::numeric, bc.decimals - c.decimals))) AS credit
    FROM ledger.postings p
    JOIN core.accounting_settings s ON s.organization_id = NEW.organization_id
    JOIN core.currencies bc ON bc.code = s.base_currency
    JOIN core.currencies c ON c.code = p.currency
    WHERE p.journal_entry_id = NEW.id
    GROUP BY p.account_id
  ) AS totals
  CROSS JOIN (VALUES (v_old_period_id, -1), (v_new_period_id, 1)) AS moves (period_id, sign)
  ORDER BY totals.account_id, moves.period_id
  ON CONFLICT (account_id, period_id)
  DO UPDATE SET
    total_debit = aggregates.total_debit + EXCLUDED.total_debit,
    total_credit = aggregates.total_credit + EXCLUDED.total_credit;

  RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER
SET
  search_path = '';

CREATE TRIGGER move_account_aggregates_period_after_valid_on_change
AFTER UPDATE OF valid_on ON ledger.journal_entries FOR EACH ROW WHEN (OLD.valid_on IS DISTINCT FROM NEW.valid_on)
EXECUTE FUNCTION ledger.move_account_aggregates_period ();
