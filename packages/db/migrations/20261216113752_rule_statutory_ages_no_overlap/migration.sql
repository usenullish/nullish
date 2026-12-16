-- At most one row of the statutory ages applies at a time per legal sex, since the payroll looks it
-- up by date. A row without an end runs indefinitely, until the next change of the law ends it.
ALTER TABLE payroll.statutory_ages
ADD CONSTRAINT statutory_ages_no_overlap EXCLUDE USING gist (
  legal_sex
  WITH
    =,
    daterange (start_on, end_on, '[]')
  WITH
    &&
);
