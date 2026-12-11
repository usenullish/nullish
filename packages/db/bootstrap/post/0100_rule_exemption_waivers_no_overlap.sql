-- An employment has at most one exemption waiver covering a year: a revoked waiver ends, and a new
-- one starts after it. A waiver without an end runs until revoked.
ALTER TABLE payroll.exemption_waivers
ADD CONSTRAINT exemption_waivers_no_overlap EXCLUDE USING gist (
  employment_id
  WITH
    =,
    int4range (start_year, end_year, '[]')
  WITH
    &&
);
