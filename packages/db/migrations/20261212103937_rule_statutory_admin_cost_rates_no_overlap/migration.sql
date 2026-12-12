-- An organization has at most one admin cost rate at a time per statutory contribution for the
-- employee's share and one for the employer's share, since the payroll looks it up by date. A rate
-- paid by the employee and the employer covers both shares. A rate without an end runs indefinitely.
ALTER TABLE payroll.statutory_admin_cost_rates
ADD CONSTRAINT statutory_admin_cost_rates_no_overlap EXCLUDE USING gist (
  organization_id
  WITH
    =,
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
