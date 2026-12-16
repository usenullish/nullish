-- The payroll settings can never be moved to a different organization once created, like the other
-- settings of an organization.
CREATE TRIGGER enforce_organization_immutable
BEFORE UPDATE ON core.payroll_settings FOR EACH ROW
EXECUTE FUNCTION core.check_organization_immutable ();
