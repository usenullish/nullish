-- An employee can only be employed, or employed again, while the other employees of the instance who
-- have not left are below its maximum (instance_rules.max_employees). An employment already over, or
-- one that was not over before the change, employs nobody new.
--
-- ⚠️ SECURITY DEFINER: a user only sees the employments of their own organizations, so the count would
-- be wrong with the user's rights.
CREATE OR REPLACE FUNCTION instance.check_instance_max_employments () RETURNS TRIGGER AS $$
DECLARE
v_max_employees integer;
v_count integer;
BEGIN
  IF NEW.end_on < current_date THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' AND (OLD.end_on IS NULL OR OLD.end_on >= current_date) THEN
    RETURN NEW;
  END IF;

  SELECT r.max_employees INTO v_max_employees
  FROM instance.instance_rules r;

  IF v_max_employees IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT count(*) INTO v_count
  FROM payroll.employees e
  WHERE e.id != NEW.employee_id
    AND payroll.is_still_employed(e.id);

  IF v_count >= v_max_employees THEN
    RAISE EXCEPTION 'This instance has reached its limit of % employees', v_max_employees
      USING ERRCODE = 'R0001';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER
SET
  search_path = '';

CREATE TRIGGER enforce_instance_max_employments
BEFORE INSERT OR UPDATE OF end_on ON payroll.employments FOR EACH ROW
EXECUTE FUNCTION instance.check_instance_max_employments ();
