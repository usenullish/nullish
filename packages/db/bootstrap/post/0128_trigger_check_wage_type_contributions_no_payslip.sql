-- The contributions a wage type is subject to cannot change once payslips use it, drafts or issued:
-- their contributions were calculated with them, and the next payslips read them again for the
-- salary paid so far in the year, e.g. for the yearly maximum of the ALV.
--
-- It runs after the change, because saving a wage type also inserts the contributions it already has,
-- with ON CONFLICT DO NOTHING: a trigger running before would refuse them too.
CREATE OR REPLACE FUNCTION payroll.check_wage_type_contributions_no_payslip () RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'DELETE' AND NOT core.organization_exists(OLD.organization_id) THEN
    RETURN NULL;
  END IF;

  IF EXISTS (
    SELECT 1 FROM payroll.lines WHERE wage_type_id IN (OLD.wage_type_id, NEW.wage_type_id)
  ) THEN
    RAISE EXCEPTION 'The contributions of the wage type % cannot be changed while payslips use it', COALESCE(NEW.wage_type_id, OLD.wage_type_id)
      USING ERRCODE = 'R0001';
  END IF;

  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_wage_type_contributions_no_payslip
AFTER INSERT OR UPDATE OF wage_type_id, contribution OR DELETE ON payroll.wage_type_contributions FOR EACH ROW
EXECUTE FUNCTION payroll.check_wage_type_contributions_no_payslip ();
