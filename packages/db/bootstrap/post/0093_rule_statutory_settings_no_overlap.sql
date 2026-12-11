-- At most one row of the statutory settings applies at a time, since the payroll looks it up by
-- date. A row without an end runs indefinitely, until the next change of the law ends it.
ALTER TABLE payroll.statutory_settings
ADD CONSTRAINT statutory_settings_no_overlap EXCLUDE USING gist (
  daterange (start_on, end_on, '[]')
  WITH
    &&
);
