-- The aggregates of the payslips are computed by triggers. The payroll schema grants the users
-- every write on its tables, so they are taken back here: users can only read them.
REVOKE INSERT,
UPDATE,
DELETE ON payroll.payslip_aggregates
FROM
  authenticated_user;
