-- An organization cannot have more employees than the rules of its plan allow
-- (plan_rules.max_employees). A plan without rules has no limit.
--
-- The employees who have left do not count. Employing one of them again is checked
-- in payroll.check_organization_max_employments.
--
-- ⚠️ SECURITY DEFINER: the count must not depend on what the user can see.
CREATE OR REPLACE FUNCTION payroll.check_organization_max_employees () RETURNS TRIGGER AS $$
DECLARE
v_max_employees integer;
v_count integer;
BEGIN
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

CREATE TRIGGER enforce_employees_max_employees
BEFORE INSERT ON payroll.employees FOR EACH ROW
EXECUTE FUNCTION payroll.check_organization_max_employees ();
