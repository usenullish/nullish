-- Seed the rates set by law in Switzerland, from Swissdec ELM 6.0.1 (Kap. 8.1 AHV/ALV), since they
-- apply: AHV/IV/EO 5.3 % since 2021 (EO raised to 0.5 %) and ALV 1.1 % up to CHF 148,200 since 2016
-- (maximum raised from CHF 126,000). Amounts are in Rappen.
INSERT INTO
  payroll.statutory_contribution_rates (
    contribution,
    start_on,
    payer,
    rate,
    annual_max_salary
  )
VALUES
  (
    'social_security',
    '2021-01-01',
    'employee_and_employer',
    5.3,
    NULL
  ),
  (
    'unemployment_insurance',
    '2016-01-01',
    'employee_and_employer',
    1.1,
    14820000
  );
