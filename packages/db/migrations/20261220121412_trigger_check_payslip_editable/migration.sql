-- A payslip is only editable while it is a draft. Once issued, what it paid cannot change anymore.
-- Only its status does.
CREATE OR REPLACE FUNCTION payroll.check_payslip_editable () RETURNS TRIGGER AS $$
BEGIN
  IF OLD.status != 'draft' AND (
    NEW.start_on IS DISTINCT FROM OLD.start_on
    OR NEW.end_on IS DISTINCT FROM OLD.end_on
    OR NEW.currency IS DISTINCT FROM OLD.currency
    OR NEW.exchange_rate IS DISTINCT FROM OLD.exchange_rate
    OR NEW.bank_relation_id IS DISTINCT FROM OLD.bank_relation_id
    OR NEW.position_id IS DISTINCT FROM OLD.position_id
    OR NEW.batch_id IS DISTINCT FROM OLD.batch_id
  ) THEN
    RAISE EXCEPTION 'Payslip % is % and cannot be modified', OLD.id, OLD.status
      USING ERRCODE = 'R0001';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_payslip_editable
BEFORE UPDATE ON payroll.payslips FOR EACH ROW
EXECUTE FUNCTION payroll.check_payslip_editable ();
