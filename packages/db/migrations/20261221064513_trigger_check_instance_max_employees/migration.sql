-- An instance cannot have more employees than its rules allow (instance_rules.max_employees), all
-- organizations together. Without rules, or without a maximum, it has no limit. The employees who
-- have left do not count. Employing one of them again is checked in
-- instance.check_instance_max_employments.
--
-- ⚠️ SECURITY DEFINER: a user only sees the employees of their own organizations, so the count would
-- be wrong with the user's rights.
CREATE OR REPLACE FUNCTION instance.check_instance_max_employees () RETURNS TRIGGER AS $$
DECLARE
v_max_employees integer;
v_count integer;
BEGIN
  SELECT r.max_employees INTO v_max_employees
  FROM instance.instance_rules r;

  IF v_max_employees IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT count(*) INTO v_count
  FROM payroll.employees e
  WHERE payroll.is_still_employed(e.id);

  IF v_count >= v_max_employees THEN
    RAISE EXCEPTION 'This instance has reached its limit of % employees', v_max_employees
      USING ERRCODE = 'R0001';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER
SET
  search_path = '';

CREATE TRIGGER enforce_instance_max_employees
BEFORE INSERT ON payroll.employees FOR EACH ROW
EXECUTE FUNCTION instance.check_instance_max_employees ();
