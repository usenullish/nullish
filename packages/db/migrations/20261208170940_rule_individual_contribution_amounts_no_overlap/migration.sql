-- An employment has at most one amount at a time per contribution and code for the employee's
-- share and one for the employer's share, since the payroll looks it up by date. An amount paid by
-- the employee and the employer covers both shares. An amount without an end runs indefinitely. An
-- amount without code counts as one more value, so that it cannot be entered twice either.
--
-- For example:
-- ┌──────────────┬──────┬──────────┬────────┬─────────────┬────────────┬────────┐
-- │ contribution │ code │  payer   │ amount │ periodicity │  start_on  │ end_on │
-- ├──────────────┼──────┼──────────┼────────┼─────────────┼────────────┼────────┤
-- │ BVG          │ BVG1 │ employer │ 3000   │ yearly      │ 2026-01-01 │ —      │
-- ├──────────────┼──────┼──────────┼────────┼─────────────┼────────────┼────────┤
-- │ BVG          │ BVG1 │ employer │ 250    │ monthly     │ 2026-07-01 │ —      │
-- └──────────────┴──────┴──────────┴────────┴─────────────┴────────────┴────────┘
--
-- The second row is refused: from July 2026, the employer's share of BVG BVG1 would have two amounts. It is accepted once the first amount ends on 2026-06-30.
--
ALTER TABLE payroll.individual_contribution_amounts
ADD CONSTRAINT individual_contribution_amounts_no_overlap EXCLUDE USING gist (
  employment_id
  WITH
    =,
    contribution
  WITH
    =,
    COALESCE(code, '')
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
