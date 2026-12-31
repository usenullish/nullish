-- The aggregates of an account follow its postings: each one is converted to the base currency of the
-- organization and rounded, then added to the totals of its account in the period its journal entry is
-- dated in. An updated posting is subtracted as it was, and added as it is.
--
-- The totals are not summed again from all the postings, because an account can have thousands of them.
-- Subtracting a posting always takes away what it added: the base currency of an organization cannot
-- change once it has journal entries.
--
-- The triggers run once per statement, so that the postings of a journal entry on the same account
-- update its row once.
--
-- ⚠️ SECURITY DEFINER: these functions run with full database rights, not the user's, because
-- users can only read ledger.account_aggregates.
CREATE OR REPLACE FUNCTION ledger.add_postings_to_account_aggregates () RETURNS TRIGGER AS $$
BEGIN
  -- Locks the journal entries first: a transaction changing the date of one of them would otherwise
  -- go unseen, and its postings would count in the period it is leaving.
  PERFORM 1 FROM ledger.journal_entries
  WHERE id IN (SELECT journal_entry_id FROM new_postings)
  ORDER BY id
  FOR NO KEY UPDATE;

  INSERT INTO ledger.account_aggregates AS aggregates (
    organization_id, account_id, period_id, total_debit, total_credit
  )
  SELECT
    je.organization_id,
    p.account_id,
    pe.id,
    sum(round(p.debit * p.exchange_rate * power(10::numeric, bc.decimals - c.decimals))),
    sum(round(p.credit * p.exchange_rate * power(10::numeric, bc.decimals - c.decimals)))
  FROM new_postings p
  JOIN ledger.journal_entries je ON je.id = p.journal_entry_id
  JOIN ledger.periods pe ON pe.organization_id = je.organization_id
    AND je.valid_on BETWEEN pe.start_on AND pe.end_on
  JOIN core.accounting_settings s ON s.organization_id = je.organization_id
  JOIN core.currencies bc ON bc.code = s.base_currency
  JOIN core.currencies c ON c.code = p.currency
  GROUP BY je.organization_id, p.account_id, pe.id
  -- Always in the same order, so that two transactions are less likely to block each other
  ORDER BY p.account_id, pe.id
  ON CONFLICT (account_id, period_id)
  DO UPDATE SET
    total_debit = aggregates.total_debit + EXCLUDED.total_debit,
    total_credit = aggregates.total_credit + EXCLUDED.total_credit;

  RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER
SET
  search_path = '';

CREATE OR REPLACE FUNCTION ledger.subtract_postings_from_account_aggregates () RETURNS TRIGGER AS $$
BEGIN
  -- Locks the journal entries first, for the same reason as when adding their postings.
  PERFORM 1 FROM ledger.journal_entries
  WHERE id IN (SELECT journal_entry_id FROM old_postings)
  ORDER BY id
  FOR NO KEY UPDATE;

  UPDATE ledger.account_aggregates AS aggregates
  SET
    total_debit = aggregates.total_debit - totals.debit,
    total_credit = aggregates.total_credit - totals.credit
  FROM (
    SELECT
      p.account_id,
      pe.id AS period_id,
      sum(round(p.debit * p.exchange_rate * power(10::numeric, bc.decimals - c.decimals))) AS debit,
      sum(round(p.credit * p.exchange_rate * power(10::numeric, bc.decimals - c.decimals))) AS credit
    FROM old_postings p
    JOIN ledger.journal_entries je ON je.id = p.journal_entry_id
    JOIN ledger.periods pe ON pe.organization_id = je.organization_id
      AND je.valid_on BETWEEN pe.start_on AND pe.end_on
    JOIN core.accounting_settings s ON s.organization_id = je.organization_id
    JOIN core.currencies bc ON bc.code = s.base_currency
    JOIN core.currencies c ON c.code = p.currency
    GROUP BY p.account_id, pe.id
  ) AS totals
  WHERE aggregates.account_id = totals.account_id
    AND aggregates.period_id = totals.period_id;

  RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER
SET
  search_path = '';

CREATE TRIGGER add_postings_to_account_aggregates_after_insert
AFTER INSERT ON ledger.postings REFERENCING NEW TABLE AS new_postings FOR EACH STATEMENT
EXECUTE FUNCTION ledger.add_postings_to_account_aggregates ();

CREATE TRIGGER subtract_postings_from_account_aggregates_after_delete
AFTER DELETE ON ledger.postings REFERENCING OLD TABLE AS old_postings FOR EACH STATEMENT
EXECUTE FUNCTION ledger.subtract_postings_from_account_aggregates ();

CREATE TRIGGER add_postings_to_account_aggregates_after_update
AFTER UPDATE ON ledger.postings REFERENCING NEW TABLE AS new_postings FOR EACH STATEMENT
EXECUTE FUNCTION ledger.add_postings_to_account_aggregates ();

CREATE TRIGGER subtract_postings_from_account_aggregates_after_update
AFTER UPDATE ON ledger.postings REFERENCING OLD TABLE AS old_postings FOR EACH STATEMENT
EXECUTE FUNCTION ledger.subtract_postings_from_account_aggregates ();
