-- Issued payslips and salary certificates read the wage type, so what they show cannot change:
-- - its kind and whether it is in the gross salary, once an issued payslip uses it;
-- - its kind and its box, once an issued certificate counts it. Every certificate counts the system
--   wage types, e.g. the AHV.
CREATE OR REPLACE FUNCTION payroll.check_wage_types_editable () RETURNS TRIGGER AS $$
BEGIN
  IF (NEW.kind, NEW.in_gross_salary) IS DISTINCT FROM (OLD.kind, OLD.in_gross_salary) AND EXISTS (
    SELECT 1
    FROM payroll.lines l
    JOIN payroll.payslips p ON p.id = l.payslip_id
    WHERE l.wage_type_id = OLD.id AND p.status != 'draft'
  ) THEN
    RAISE EXCEPTION 'Wage type % is used by an issued payslip, its kind and whether it counts in the gross salary cannot be modified', OLD.id
      USING ERRCODE = 'R0001';
  END IF;

  IF (NEW.kind, NEW.salary_certificate_box) IS DISTINCT FROM (OLD.kind, OLD.salary_certificate_box) AND (
    EXISTS (
      SELECT 1
      FROM payroll.lines l
      JOIN payroll.payslips p ON p.id = l.payslip_id
      JOIN payroll.employments e ON e.id = p.employment_id
      JOIN payroll.salary_certificates c ON c.employee_id = e.employee_id
        AND c.year = extract(YEAR FROM p.start_on)
      WHERE l.wage_type_id = OLD.id AND c.status = 'issued'
    )
    OR (
      EXISTS (SELECT 1 FROM payroll.system_wage_types WHERE wage_type_id = OLD.id)
      AND EXISTS (
        SELECT 1 FROM payroll.salary_certificates
        WHERE organization_id = OLD.organization_id AND status = 'issued'
      )
    )
  ) THEN
    RAISE EXCEPTION 'Wage type % is used by an issued salary certificate, its kind and its box cannot be modified', OLD.id
      USING ERRCODE = 'R0001';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_wage_type_editable
BEFORE UPDATE OF kind,
in_gross_salary,
salary_certificate_box ON payroll.wage_types FOR EACH ROW
EXECUTE FUNCTION payroll.check_wage_types_editable ();
