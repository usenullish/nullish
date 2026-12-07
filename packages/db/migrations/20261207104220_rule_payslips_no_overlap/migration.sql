-- An employment has at most one payslip per day worked, so that a day is never paid twice.
--
-- For example:
-- ┌────────────┬────────────┬────────────┐
-- │ employment │  start_on  │   end_on   │
-- ├────────────┼────────────┼────────────┤
-- │ Jane       │ 2026-12-01 │ 2026-12-31 │
-- ├────────────┼────────────┼────────────┤
-- │ Jane       │ 2026-12-15 │ 2026-12-31 │
-- └────────────┴────────────┴────────────┘
--
-- The second row is refused: from 15 December 2026, Jane would be paid twice.
ALTER TABLE payroll.payslips
ADD CONSTRAINT payslips_no_overlap EXCLUDE USING gist (
  employment_id
  WITH
    =,
    daterange (start_on, end_on, '[]')
  WITH
    &&
);
