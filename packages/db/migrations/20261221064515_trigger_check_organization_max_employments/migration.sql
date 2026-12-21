-- An employee can only be employed, or employed again, while the other employees who have not left
-- are below the maximum of the plan (plan_rules.max_employees). An employment already over, or one
-- that was not over before the change, employs nobody new.
--
-- ⚠️ SECURITY DEFINER: the count must not depend on what the user can see.
CREATE OR REPLACE FUNCTION payroll.check_organization_max_employments () RETURNS TRIGGER AS $$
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
  FROM subscription.subscriptions s
  JOIN subscription.plans p ON p.id = s.plan_id
  JOIN subscription.plan_rules r ON r.id = p.plan_rules_id
  WHERE s.organization_id = NEW.organization_id;

  IF NOT FOUND THEN
    RETURN NEW;
  END IF;

  IF v_max_employees IS NULL THEN
    RAISE EXCEPTION 'The plan of organization % does not include employees', NEW.organization_id
      USING ERRCODE = 'R0001';
  END IF;

  SELECT count(*) INTO v_count
  FROM payroll.employees e
  WHERE e.organization_id = NEW.organization_id
    AND e.id != NEW.employee_id
    AND payroll.is_still_employed(e.id);

  IF v_count >= v_max_employees THEN
    RAISE EXCEPTION 'Organization % has reached its limit of % employees', NEW.organization_id, v_max_employees
      USING ERRCODE = 'R0001';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER
SET
  search_path = '';

CREATE TRIGGER enforce_employments_max_employees
BEFORE INSERT OR UPDATE OF end_on ON payroll.employments FOR EACH ROW
EXECUTE FUNCTION payroll.check_organization_max_employments ();
