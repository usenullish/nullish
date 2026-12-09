-- Migration for existing organizations created before the payroll existed.
--
-- Gives every organization that already exists the payroll system accounts its chart now marks,
-- like new organizations get them from seed_default_accounts_on_organization_created. An
-- organization that deleted the account, or already uses it for another purpose, keeps its
-- system accounts as they are.
INSERT INTO
  ledger.system_accounts (organization_id, account_id, purpose)
SELECT
  o.id,
  a.id,
  t.purpose
FROM
  core.organizations o
  JOIN templates.ledger_accounts t ON t.legal_form = o.legal_form
  JOIN ledger.accounts a ON a.organization_id = o.id
  AND a.code = t.code
WHERE
  t.purpose IN (
    'payroll_clearing',
    'social_security_due',
    'social_security_expense',
    'family_allowance_due',
    'family_allowance_expense',
    'accident_insurance_due',
    'accident_insurance_expense',
    'sickness_insurance_due',
    'sickness_insurance_expense',
    'occupational_pension_due',
    'occupational_pension_expense'
  )
ON CONFLICT DO NOTHING;
