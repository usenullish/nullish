-- An employment has at most one waiver of an exemption covering a year: a revoked waiver ends, and a
-- new one starts after it. A waiver without an end runs until revoked. Waivers of the retiree
-- exemption and of the small salary are independent.
ALTER TABLE payroll.exemption_waivers
ADD CONSTRAINT exemption_waivers_no_overlap EXCLUDE USING gist (
  employment_id
  WITH
    =,
    type
  WITH
    =,
    int4range (start_year, end_year, '[]')
  WITH
    &&
);
