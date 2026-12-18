-- A working schedule can never be moved to a different organization once created, like the other
-- records of an organization.
CREATE TRIGGER enforce_organization_immutable
BEFORE UPDATE ON payroll.working_schedules FOR EACH ROW
EXECUTE FUNCTION core.check_organization_immutable ();
