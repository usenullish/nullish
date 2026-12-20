-- Seed the rates set by law in Switzerland, from Swissdec ELM 6.0.1 (Kap. 8.1 AHV/ALV), since they
-- apply: AHV/IV/EO 5.3 % since 2021 (EO raised to 0.5 %), with CHF 16,800 a year exempt for the
-- retirees, and ALV 1.1 % up to CHF 148,200 since 2016 (maximum raised from CHF 126,000). Amounts are
-- in Rappen.
--
-- Both are only owed on request up to a small salary per employer and year (Art. 34d AHVV): CHF 2,300
-- since 2011, CHF 2,500 since 2025. Hence the rows split on 2025-01-01.
INSERT INTO
  payroll.statutory_contribution_rates (
    contribution,
    start_on,
    end_on,
    payer,
    rate,
    currency,
    annual_max_salary,
    retiree_annual_exemption,
    small_salary_annual_limit
  )
VALUES
  (
    'social_security',
    '2021-01-01',
    '2024-12-31',
    'employee_and_employer',
    5.3,
    'CHF',
    NULL,
    1680000,
    230000
  ),
  (
    'social_security',
    '2025-01-01',
    NULL,
    'employee_and_employer',
    5.3,
    'CHF',
    NULL,
    1680000,
    250000
  ),
  (
    'unemployment_insurance',
    '2016-01-01',
    '2024-12-31',
    'employee_and_employer',
    1.1,
    'CHF',
    14820000,
    NULL,
    230000
  ),
  (
    'unemployment_insurance',
    '2025-01-01',
    NULL,
    'employee_and_employer',
    1.1,
    'CHF',
    14820000,
    NULL,
    250000
  );
