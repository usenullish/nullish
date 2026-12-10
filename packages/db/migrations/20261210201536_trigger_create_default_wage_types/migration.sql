-- When a new organization is created, seed its wage types from the wage_types template, each booked
-- on the account of the organization that the template links for its legal form.
-- ⚠️ This trigger must fire after seed_default_accounts_on_organization_created, which seeds the
-- accounts: Postgres fires the triggers of a table in the alphabetical order of their names.
CREATE OR REPLACE FUNCTION payroll.seed_wage_types_for_organization () RETURNS TRIGGER AS $$
BEGIN
INSERT INTO payroll.wage_types (
  organization_id, code, kind, account_id, in_gross_salary, salary_certificate_box
)
SELECT NEW.id, t.code, t.kind, a.id, t.in_gross_salary, t.salary_certificate_box
FROM templates.wage_types t
         JOIN templates.wage_type_ledger_accounts tl ON tl.wage_type_id = t.id
         JOIN templates.ledger_accounts l ON l.id = tl.ledger_account_id AND l.legal_form = NEW.legal_form
         JOIN ledger.accounts a ON a.organization_id = NEW.id AND a.code = l.code;

-- Create the contributions the wage types are subject to
INSERT INTO payroll.wage_type_contributions (organization_id, wage_type_id, contribution)
SELECT NEW.id, w.id, tc.contribution
FROM templates.wage_type_contributions tc
         JOIN templates.wage_types t ON t.id = tc.wage_type_id
         JOIN payroll.wage_types w ON w.organization_id = NEW.id AND w.code = t.code;

-- Create the system wage types references
INSERT INTO payroll.system_wage_types (organization_id, wage_type_id, purpose)
SELECT NEW.id, w.id, t.purpose
FROM templates.wage_types t
         JOIN payroll.wage_types w ON w.organization_id = NEW.id AND w.code = t.code
WHERE t.purpose IS NOT NULL;

RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER seed_wage_types_on_organization_created
AFTER INSERT ON core.organizations FOR EACH ROW
EXECUTE FUNCTION payroll.seed_wage_types_for_organization ();
