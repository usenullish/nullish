-- An organization has at most one admin cost rate at a time per statutory contribution, since the
-- payroll looks it up by date. A rate without an end runs indefinitely.
ALTER TABLE payroll.statutory_admin_cost_rates
ADD CONSTRAINT statutory_admin_cost_rates_no_overlap EXCLUDE USING gist (
  organization_id
  WITH
    =,
    contribution
  WITH
    =,
    daterange (start_on, end_on, '[]')
  WITH
    &&
);
