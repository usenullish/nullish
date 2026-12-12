-- Seed the ages set by law in Switzerland, in months, from Swissdec ELM 6.0.1 (Kap. 8.1.1 AHV-/ALV-
-- Beitragspflicht).
--
-- Contributions are owed from the 1st of January after the 17th birthday (204 months), for everyone.
--
-- The first rows start in 1948, when the AHV began, so that every employee matches one when turning 17.
-- The men retire at 65 (780 months). The women retired at 64 (768 months) since 2005, and with the
-- AHV 21 reform their age rises by 3 months a year until 65 in 2028, by year of birth:
-- ┌──────┬──────────────────────────┬────────────┐
-- │ year │       reference age      │ born in    │
-- ├──────┼──────────────────────────┼────────────┤
-- │ 2024 │ 64 years                 │ 1960       │
-- │ 2025 │ 64 years and 3 months    │ 1961       │
-- │ 2026 │ 64 years and 6 months    │ 1962       │
-- │ 2027 │ 64 years and 9 months    │ 1963       │
-- │ 2028 │ 65 years                 │ 1964 on    │
-- └──────┴──────────────────────────┴────────────┘
INSERT INTO
  payroll.statutory_ages (
    legal_sex,
    start_on,
    end_on,
    contribution_start_age_months,
    retirement_age_months
  )
VALUES
  ('male', '1948-01-01', NULL, 204, 780),
  ('female', '1948-01-01', '2024-12-31', 204, 768),
  ('female', '2025-01-01', '2025-12-31', 204, 771),
  ('female', '2026-01-01', '2026-12-31', 204, 774),
  ('female', '2027-01-01', '2027-12-31', 204, 777),
  ('female', '2028-01-01', NULL, 204, 780);
