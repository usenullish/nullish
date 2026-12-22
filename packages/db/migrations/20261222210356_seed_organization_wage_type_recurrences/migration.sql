-- Migration for existing organizations created before the recurrences of the wage types existed.
--
-- Gives the wage types of every organization the recurrences they allow:
-- - a wage type of the template: the recurrences of the template, like new organizations get them;
-- - a wage type the organization created itself: all of them;
-- - every recurrence an existing wage already uses, so that no wage breaks the rule of its wage type,
--   e.g. a 13th month salary entered every month.
INSERT INTO
  payroll.wage_type_recurrences (organization_id, wage_type_id, recurrence)
SELECT
  w.organization_id,
  w.id,
  tr.recurrence
FROM
  templates.wage_type_recurrences tr
  JOIN templates.wage_types t ON t.id = tr.wage_type_id
  JOIN payroll.wage_types w ON w.code = t.code
ON CONFLICT (wage_type_id, recurrence) DO NOTHING;

INSERT INTO
  payroll.wage_type_recurrences (organization_id, wage_type_id, recurrence)
SELECT
  w.organization_id,
  w.id,
  r.recurrence
FROM
  payroll.wage_types w
  CROSS JOIN unnest(enum_range(NULL::payroll.wage_recurrence_v2)) AS r (recurrence)
WHERE
  NOT EXISTS (
    SELECT
      1
    FROM
      templates.wage_types t
    WHERE
      t.code = w.code
  )
ON CONFLICT (wage_type_id, recurrence) DO NOTHING;

INSERT INTO
  payroll.wage_type_recurrences (organization_id, wage_type_id, recurrence)
SELECT DISTINCT
  organization_id,
  wage_type_id,
  recurrence
FROM
  payroll.wages
ON CONFLICT (wage_type_id, recurrence) DO NOTHING;
