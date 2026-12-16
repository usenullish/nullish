-- Migration for existing organizations created before the payroll existed.
--
-- Gives every organization that already exists the wage types of the template, like new
-- organizations get them from seed_wage_types_on_organization_created (see the migration
-- trigger_create_default_wage_types), with the same three inserts. An organization whose chart
-- of accounts no longer has the account of a wage type, or has since added child accounts to it, does
-- not get that wage type: a wage type is only booked on an account without children.
INSERT INTO
  payroll.wage_types (
    organization_id,
    code,
    kind,
    account_id,
    in_gross_salary,
    salary_certificate_box
  )
SELECT
  o.id,
  t.code,
  t.kind,
  a.id,
  t.in_gross_salary,
  t.salary_certificate_box
FROM
  core.organizations o
  CROSS JOIN templates.wage_types t
  JOIN templates.wage_type_ledger_accounts tl ON tl.wage_type_id = t.id
  JOIN templates.ledger_accounts l ON l.id = tl.ledger_account_id
  AND l.legal_form = o.legal_form
  JOIN ledger.accounts a ON a.organization_id = o.id
  AND a.code = l.code
WHERE
  NOT EXISTS (
    SELECT
      1
    FROM
      ledger.accounts c
    WHERE
      c.parent_id = a.id
  )
ON CONFLICT (organization_id, code) DO NOTHING;

INSERT INTO
  payroll.wage_type_contributions (organization_id, wage_type_id, contribution)
SELECT
  w.organization_id,
  w.id,
  tc.contribution
FROM
  templates.wage_type_contributions tc
  JOIN templates.wage_types t ON t.id = tc.wage_type_id
  JOIN payroll.wage_types w ON w.code = t.code
ON CONFLICT (wage_type_id, contribution) DO NOTHING;

INSERT INTO
  payroll.system_wage_types (organization_id, wage_type_id, purpose)
SELECT
  w.organization_id,
  w.id,
  t.purpose
FROM
  templates.wage_types t
  JOIN payroll.wage_types w ON w.code = t.code
WHERE
  t.purpose IS NOT NULL
ON CONFLICT (organization_id, purpose) DO NOTHING;
