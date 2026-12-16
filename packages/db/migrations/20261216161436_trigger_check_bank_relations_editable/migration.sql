-- An account printed on an issued payslip cannot change, so that the payslip keeps showing the account
-- it was paid to. It can still be disabled, when the employee changes banks. Deleting it is
-- refused by the reference of the payslip.
CREATE OR REPLACE FUNCTION payroll.check_bank_relations_editable () RETURNS TRIGGER AS $$
BEGIN
  IF (
    NEW.employee_id IS DISTINCT FROM OLD.employee_id
    OR NEW.name IS DISTINCT FROM OLD.name
    OR NEW.iban IS DISTINCT FROM OLD.iban
    OR NEW.account_holder IS DISTINCT FROM OLD.account_holder
  ) AND EXISTS (
    SELECT 1 FROM payroll.payslips WHERE bank_relation_id = OLD.id AND status != 'draft'
  ) THEN
    RAISE EXCEPTION 'Bank relation % is used by an issued payslip and cannot be modified', OLD.id
      USING ERRCODE = 'R0001';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_bank_relation_editable
BEFORE UPDATE ON payroll.bank_relations FOR EACH ROW
EXECUTE FUNCTION payroll.check_bank_relations_editable ();
