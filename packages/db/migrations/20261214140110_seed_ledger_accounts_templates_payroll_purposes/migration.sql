-- Marks the accounts the payroll books on as system accounts, in the charts of every legal form:
-- the payroll clearing account the wages and the net salary go through, and for each insurance
-- the account owed to it (its share and the share deducted from the employees) and the expense
-- account of the share the employer pays.
UPDATE templates.ledger_accounts t
SET
  purpose = p.purpose::ledger.system_account_purpose_v2
FROM
  (
    VALUES
      ('1091', 'payroll_clearing'),
      ('2271', 'social_security_due'),
      ('5700', 'social_security_expense'),
      ('2272', 'family_allowance_due'),
      ('5710', 'family_allowance_expense'),
      ('2273', 'accident_insurance_due'),
      ('5730', 'accident_insurance_expense'),
      ('2274', 'sickness_insurance_due'),
      ('5740', 'sickness_insurance_expense'),
      ('2270', 'occupational_pension_due'),
      ('5720', 'occupational_pension_expense')
  ) AS p (code, purpose)
WHERE
  t.code = p.code;
