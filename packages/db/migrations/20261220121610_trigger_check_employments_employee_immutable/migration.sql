-- An employment never moves to another employee.
CREATE OR REPLACE FUNCTION payroll.check_employments_employee_immutable () RETURNS TRIGGER AS $$
BEGIN
  IF NEW.employee_id != OLD.employee_id THEN
    RAISE EXCEPTION 'employee_id cannot be changed once set (row %)', OLD.id;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_employments_employee_immutable
BEFORE UPDATE ON payroll.employments FOR EACH ROW
EXECUTE FUNCTION payroll.check_employments_employee_immutable ();
