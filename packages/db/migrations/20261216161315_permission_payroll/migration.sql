-- Grants the authenticated_user role access to the payroll schema, like the other modules. The
-- row-level security policies decide which rows a user reads and writes.
GRANT USAGE ON SCHEMA payroll TO authenticated_user;

ALTER DEFAULT PRIVILEGES IN SCHEMA payroll
GRANT
SELECT
,
  INSERT,
UPDATE,
DELETE ON TABLES TO authenticated_user;

GRANT
SELECT
,
  INSERT,
UPDATE,
DELETE ON ALL TABLES IN SCHEMA payroll TO authenticated_user;
