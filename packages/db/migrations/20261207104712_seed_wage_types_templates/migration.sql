-- Seed the wage_types template with a short set of the Swissdec sample wage types (Swissdec ELM
-- 6.0.1, Kap. 5.2.1 Musterlohnarten): their numbers, whether they count for the gross salary, their
-- box of the Lohnausweis, and the contributions they are subject to: the social security
-- (AHV/IV/EO/ALV), the accident (UVG) and the sickness (KTG) insurances.
INSERT INTO
  templates.wage_types (
    code,
    purpose,
    kind,
    in_gross_salary,
    salary_certificate_box
  )
VALUES
  ('1000', NULL, 'earning', true, '1'),
  ('1005', NULL, 'earning', true, '1'),
  ('1200', NULL, 'earning', true, '1'),
  ('1210', NULL, 'earning', true, '3'),
  ('3000', NULL, 'earning', true, '1'),
  ('6000', NULL, 'earning', false, '13.1.1'),
  ('6070', NULL, 'earning', false, '13.2.3'),
  (
    '5010',
    'social_security_contribution',
    'deduction',
    false,
    '9'
  ),
  (
    '5012',
    'unemployment_insurance_contribution',
    'deduction',
    false,
    '9'
  ),
  (
    '5020',
    'accident_insurance_contribution',
    'deduction',
    false,
    '9'
  ),
  (
    '5040',
    'sickness_insurance_contribution',
    'deduction',
    false,
    NULL
  ),
  (
    '5050',
    'occupational_pension_contribution',
    'deduction',
    false,
    '10.1'
  ),
  ('5060', NULL, 'deduction', false, '12');

-- The account of each wage type, in the chart of accounts of every legal form: the deductions and
-- the child allowances, refunded by the family allowance fund, are booked on what is due to the
-- insurances, like an accountant books a salary.
INSERT INTO
  templates.wage_type_ledger_accounts (wage_type_id, ledger_account_id)
SELECT
  w.id,
  l.id
FROM
  (
    VALUES
      ('1000', '5000'),
      ('1005', '5000'),
      ('1200', '5000'),
      ('1210', '5002'),
      ('3000', '2271'),
      ('6000', '5820'),
      ('6070', '5832'),
      ('5010', '2271'),
      ('5012', '2271'),
      ('5020', '2273'),
      ('5040', '2274'),
      ('5050', '2270'),
      ('5060', '2279')
  ) AS m (wage_type_code, account_code)
  JOIN templates.wage_types w ON w.code = m.wage_type_code
  JOIN templates.ledger_accounts l ON l.code = m.account_code;

INSERT INTO
  templates.wage_type_contributions (wage_type_id, contribution)
SELECT
  w.id,
  c.contribution::payroll.wage_type_contribution
FROM
  templates.wage_types w
  JOIN (
    VALUES
      ('1000', 'social_security'),
      ('1000', 'accident_insurance'),
      ('1000', 'sickness_insurance'),
      ('1005', 'social_security'),
      ('1005', 'accident_insurance'),
      ('1005', 'sickness_insurance'),
      ('1200', 'social_security'),
      ('1200', 'accident_insurance'),
      ('1200', 'sickness_insurance'),
      ('1210', 'social_security'),
      ('1210', 'accident_insurance'),
      ('1210', 'sickness_insurance')
  ) AS c (wage_type_code, contribution) ON c.wage_type_code = w.code;
