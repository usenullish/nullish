-- An employment is paid a wage type only once at a time: a new amount, e.g. a raise, starts after
-- the previous one ended. A wage without an end runs indefinitely.
ALTER TABLE payroll.wages
ADD CONSTRAINT wages_no_overlap EXCLUDE USING gist (
  employment_id
  WITH
    =,
    wage_type_id
  WITH
    =,
    daterange (start_on, end_on, '[]')
  WITH
    &&
);
