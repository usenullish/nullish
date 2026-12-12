-- A wage type that changes between adding and taking away, or in or out of the gross salary,
-- recomputes the aggregates of the draft payslips with a line of it. Issued payslips keep the
-- aggregates they were issued with.
CREATE OR REPLACE FUNCTION payroll.refresh_payslip_aggregates_wage_types () RETURNS TRIGGER AS $$
BEGIN
  PERFORM payroll.compute_payslip_aggregates(drafts.id)
  FROM (
    SELECT DISTINCT p.id
    FROM payroll.lines l
    JOIN payroll.payslips p ON p.id = l.payslip_id
    WHERE l.wage_type_id = NEW.id
      AND p.status = 'draft'
  ) AS drafts;

  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER refresh_payslip_aggregates_wage_types
AFTER UPDATE ON payroll.wage_types FOR EACH ROW WHEN (
  OLD.kind IS DISTINCT FROM NEW.kind
  OR OLD.in_gross_salary IS DISTINCT FROM NEW.in_gross_salary
)
EXECUTE FUNCTION payroll.refresh_payslip_aggregates_wage_types ();
