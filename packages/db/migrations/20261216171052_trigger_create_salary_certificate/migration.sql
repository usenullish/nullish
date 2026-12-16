-- Issuing a payslip creates the draft salary certificate of its employee for the year of the payslip,
-- when there is none yet, with its attributes. What does not change from one year to the next, the
-- transport, the meals and the expenses, is taken over from the certificate of the previous year.
CREATE OR REPLACE FUNCTION payroll.create_salary_certificate () RETURNS TRIGGER AS $$
DECLARE
  certificate_employee_id uuid;
  certificate_year integer := extract(YEAR FROM NEW.start_on);
  certificate_id uuid;
BEGIN
  SELECT employee_id INTO certificate_employee_id FROM payroll.employments WHERE id = NEW.employment_id;

  INSERT INTO payroll.salary_certificates (organization_id, employee_id, year)
  VALUES (NEW.organization_id, certificate_employee_id, certificate_year)
  ON CONFLICT (employee_id, year) DO NOTHING
  RETURNING id INTO certificate_id;

  IF certificate_id IS NULL THEN
    RETURN NEW;
  END IF;

  INSERT INTO payroll.salary_certificate_attributes (
    organization_id, salary_certificate_id, free_transport, canteen_meals, standard_expenses
  )
  SELECT
    NEW.organization_id,
    certificate_id,
    coalesce(previous.free_transport, false),
    coalesce(previous.canteen_meals, false),
    coalesce(previous.standard_expenses, false)
  FROM (SELECT 1) AS one
  LEFT JOIN (
    SELECT a.free_transport, a.canteen_meals, a.standard_expenses
    FROM payroll.salary_certificates c
    JOIN payroll.salary_certificate_attributes a ON a.salary_certificate_id = c.id
    WHERE c.employee_id = certificate_employee_id AND c.year = certificate_year - 1
  ) AS previous ON true;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER create_salary_certificate_after_payslip_issued
AFTER UPDATE OF status ON payroll.payslips FOR EACH ROW WHEN (
  OLD.status IS DISTINCT FROM NEW.status
  AND NEW.status = 'issued'
)
EXECUTE FUNCTION payroll.create_salary_certificate ();
