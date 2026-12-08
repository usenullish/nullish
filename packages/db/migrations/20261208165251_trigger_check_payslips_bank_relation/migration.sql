-- A payslip is paid to an account of the employee of its employment.
CREATE OR REPLACE FUNCTION payroll.check_payslips_bank_relation () RETURNS TRIGGER AS $$
BEGIN
  IF NEW.bank_relation_id IS NOT NULL AND (
    SELECT employee_id FROM payroll.bank_relations WHERE id = NEW.bank_relation_id
  ) IS DISTINCT FROM (
    SELECT employee_id FROM payroll.employments WHERE id = NEW.employment_id
  ) THEN
    RAISE EXCEPTION 'bank_relation_id must be an account of the employee of payslip %', NEW.id
      USING ERRCODE = 'R0001';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_payslip_bank_relation
BEFORE INSERT OR UPDATE ON payroll.payslips FOR EACH ROW
EXECUTE FUNCTION payroll.check_payslips_bank_relation ();
