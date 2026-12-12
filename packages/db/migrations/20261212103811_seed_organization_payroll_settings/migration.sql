-- Migration for existing organizations created before the payroll existed.
--
-- Gives every organization that already exists its payroll settings row, like new organizations
-- get it from seed_payroll_settings_on_organization_created (see the migration
-- trigger_create_default_payroll_settings).
INSERT INTO
  core.payroll_settings (organization_id)
SELECT
  o.id
FROM
  core.organizations o
ON CONFLICT (organization_id) DO NOTHING;
