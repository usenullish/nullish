-- When a new organization is created, we create its payroll settings row, rounding the payslips to
-- five units of the base currency by default (e.g. 5 Rappen).
CREATE OR REPLACE FUNCTION core.seed_payroll_settings_for_organization () RETURNS TRIGGER AS $$
BEGIN
INSERT INTO core.payroll_settings (organization_id)
VALUES (NEW.id);

RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER seed_payroll_settings_on_organization_created
AFTER INSERT ON core.organizations FOR EACH ROW
EXECUTE FUNCTION core.seed_payroll_settings_for_organization ();
