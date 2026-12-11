-- The positions of an employment cannot overlap: a change of working time starts a new position once
-- the previous one ended. A position without an end runs indefinitely.
ALTER TABLE payroll.positions
ADD CONSTRAINT positions_no_overlap EXCLUDE USING gist (
  employment_id
  WITH
    =,
    daterange (start_on, end_on, '[]')
  WITH
    &&
);
