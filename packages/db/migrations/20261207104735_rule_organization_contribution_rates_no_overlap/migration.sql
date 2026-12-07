-- An organization has at most one rate at a time per contribution, code and legal sex for the
-- employee's share and one for the employer's share, since the payroll looks it up by date. A rate
-- paid by the employee and the employer covers both shares. A rate without an end runs
-- indefinitely. A rate without code or legal sex counts as one more value, so that it cannot be
-- entered twice either.
--
-- For example:
-- ┌──────────────┬──────┬───────────┬──────────┬──────┬────────────┬────────┐
-- │ contribution │ code │ legal_sex │  payer   │ rate │  start_on  │ end_on │
-- ├──────────────┼──────┼───────────┼──────────┼──────┼────────────┼────────┤
-- │ KTG          │ A1   │ male      │ employee │ 1.05 │ 2026-01-01 │ —      │
-- ├──────────────┼──────┼───────────┼──────────┼──────┼────────────┼────────┤
-- │ KTG          │ A1   │ male      │ employee │ 1.10 │ 2026-07-01 │ —      │
-- └──────────────┴──────┴───────────┴──────────┴──────┴────────────┴────────┘
--
-- The second row is refused: from July 2026, the employee's share of KTG A1 for men would have two rates, 1.05 and 1.10.
--
ALTER TABLE payroll.organization_contribution_rates
ADD CONSTRAINT organization_contribution_rates_no_overlap EXCLUDE USING gist (
  organization_id
  WITH
    =,
    contribution
  WITH
    =,
    COALESCE(code, '')
  WITH
    =,
    (
      CASE legal_sex
        WHEN 'female' THEN 1
        WHEN 'male' THEN 2
        -- NULL (everyone) becomes 0, otherwise two rates for everyone would never be equal
        ELSE 0
      END
    )
  WITH
    =,
    (
      CASE payer
        WHEN 'employee' THEN int4range (1, 1, '[]')
        WHEN 'employer' THEN int4range (2, 2, '[]')
        ELSE int4range (1, 2, '[]')
      END
    )
  WITH
    &&,
    daterange (start_on, end_on, '[]')
  WITH
    &&
);
