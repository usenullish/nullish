-- Migration for existing organizations created before the working schedules existed.
--
-- Gives every organization without a working schedule the first one, like new organizations get it
-- from seed_working_schedule_on_organization_created (see the migration
-- trigger_create_default_working_schedule).
INSERT INTO
  payroll.working_schedules (organization_id, weekly_hours)
SELECT
  o.id,
  42
FROM
  core.organizations o
WHERE
  NOT EXISTS (
    SELECT
      1
    FROM
      payroll.working_schedules w
    WHERE
      w.organization_id = o.id
  );
