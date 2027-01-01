-- Gives the accounts their aggregates for the postings that exist already, converted and rounded like
-- those the triggers add.
--
-- It must run in the same transaction as the creation of the triggers, as all pending migrations do:
-- creating them blocks the changes to the postings until the commit, so that none is missed or
-- counted twice.
INSERT INTO
  ledger.account_aggregates (
    organization_id,
    account_id,
    period_id,
    total_debit,
    total_credit
  )
SELECT
  je.organization_id,
  p.account_id,
  pe.id,
  sum(
    round(
      p.debit * p.exchange_rate * power(10::numeric, bc.decimals - c.decimals)
    )
  ),
  sum(
    round(
      p.credit * p.exchange_rate * power(10::numeric, bc.decimals - c.decimals)
    )
  )
FROM
  ledger.postings p
  JOIN ledger.journal_entries je ON je.id = p.journal_entry_id
  JOIN ledger.periods pe ON pe.organization_id = je.organization_id
  AND je.valid_on BETWEEN pe.start_on AND pe.end_on
  JOIN core.accounting_settings s ON s.organization_id = je.organization_id
  JOIN core.currencies bc ON bc.code = s.base_currency
  JOIN core.currencies c ON c.code = p.currency
GROUP BY
  je.organization_id,
  p.account_id,
  pe.id;
