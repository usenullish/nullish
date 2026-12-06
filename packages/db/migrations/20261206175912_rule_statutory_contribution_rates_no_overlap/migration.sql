-- A contribution has at most one rate set by law at a time for the employee's share and one for the
-- employer's share, since the payroll looks it up by date. A rate paid by the employee and the
-- employer covers both shares. A rate without an end runs indefinitely.
--
-- For example:
-- ┌──────────────┬───────────────────────┬──────┬────────────┬────────┐
-- │ contribution │         payer         │ rate │  start_on  │ end_on │
-- ├──────────────┼───────────────────────┼──────┼────────────┼────────┤
-- │ AHV          │ employee and employer │ 5.3  │ 2021-01-01 │ —      │
-- ├──────────────┼───────────────────────┼──────┼────────────┼────────┤
-- │ AHV          │ employer              │ 5.4  │ 2027-01-01 │ —      │
-- └──────────────┴───────────────────────┴──────┴────────────┴────────┘
--
-- The second row is refused: in 2027 the employer's share of AHV would have two rates, 5.3 and 5.4.
--
ALTER TABLE payroll.statutory_contribution_rates
ADD CONSTRAINT statutory_contribution_rates_no_overlap EXCLUDE USING gist (
  contribution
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
