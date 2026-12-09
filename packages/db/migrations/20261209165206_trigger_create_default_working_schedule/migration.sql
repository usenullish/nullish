-- When a new organization is created, we create its first working schedule, since every employment
-- references one (Swissdec ELM 6.0.1, Kap. 4.2.3 and 12.4.2). The 42 weekly hours are the example of
-- the guidelines, the organization changes them to its own.
CREATE OR REPLACE FUNCTION payroll.seed_working_schedule_for_organization () RETURNS TRIGGER AS $$
BEGIN
INSERT INTO payroll.working_schedules (organization_id, weekly_hours)
VALUES (NEW.id, 42);

RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER seed_working_schedule_on_organization_created
AFTER INSERT ON core.organizations FOR EACH ROW
EXECUTE FUNCTION payroll.seed_working_schedule_for_organization ();
