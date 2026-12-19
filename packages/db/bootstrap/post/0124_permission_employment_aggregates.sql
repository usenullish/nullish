-- The aggregates of the employments are computed by a trigger. The payroll schema grants the users
-- every write on its tables, so they are taken back here: users can only read them.
REVOKE INSERT,
UPDATE,
DELETE ON payroll.employment_aggregates
FROM
  authenticated_user;
