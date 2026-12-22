-- Replaces payroll.seed_wage_types_for_organization (20261220133021_trigger_create_default_wage_types)
-- so that the wage types of a new organization also get the recurrences of the template, like their
-- contributions.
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

-- Create the recurrences the wages of the wage types can be paid with
INSERT INTO payroll.wage_type_recurrences (organization_id, wage_type_id, recurrence)
SELECT NEW.id, w.id, tr.recurrence
FROM templates.wage_type_recurrences tr
         JOIN templates.wage_types t ON t.id = tr.wage_type_id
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
