-- Whether an employee is still employed: they have an employment that is not over, or none yet
-- because they were just added.
CREATE OR REPLACE FUNCTION payroll.is_still_employed (p_employee_id uuid) RETURNS boolean AS $$
  SELECT NOT EXISTS (
    SELECT 1
    FROM payroll.employments
    WHERE employee_id = p_employee_id
  ) OR EXISTS (
    SELECT 1
    FROM payroll.employments
    WHERE employee_id = p_employee_id
      AND (end_on IS NULL OR end_on >= current_date)
  );
$$ LANGUAGE sql STABLE;
