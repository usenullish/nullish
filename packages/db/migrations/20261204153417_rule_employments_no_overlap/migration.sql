-- The employments of an employee cannot overlap: a re-entry starts after the previous employment
-- ended. An employment without an end runs indefinitely.
ALTER TABLE payroll.employments
ADD CONSTRAINT employments_no_overlap EXCLUDE USING gist (
  employee_id
  WITH
    =,
    daterange (start_on, end_on, '[]')
  WITH
    &&
);
