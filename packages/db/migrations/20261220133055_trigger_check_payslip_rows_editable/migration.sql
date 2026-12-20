-- The lines and the contributions of a payslip can only be added, changed or deleted while the
-- payslip is a draft. Nor can they move from an issued payslip to a draft.
CREATE OR REPLACE FUNCTION payroll.check_payslip_row_editable () RETURNS TRIGGER AS $$
DECLARE
issued_payslip_id uuid;
payslip_status payroll.payslip_status;
BEGIN
  IF TG_OP = 'DELETE' AND NOT core.organization_exists(OLD.organization_id) THEN
    RETURN OLD;
  END IF;

  SELECT id, status INTO issued_payslip_id, payslip_status
  FROM payroll.payslips
  WHERE id IN (OLD.payslip_id, NEW.payslip_id) AND status != 'draft'
  LIMIT 1;

  IF FOUND THEN
    RAISE EXCEPTION 'Payslip % is % and its rows cannot be modified', issued_payslip_id, payslip_status
      USING ERRCODE = 'R0001';
  END IF;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_payslip_row_editable
BEFORE INSERT OR UPDATE OR DELETE ON payroll.lines FOR EACH ROW
EXECUTE FUNCTION payroll.check_payslip_row_editable ();

CREATE TRIGGER enforce_payslip_row_editable
BEFORE INSERT OR UPDATE OR DELETE ON payroll.statutory_contributions FOR EACH ROW
EXECUTE FUNCTION payroll.check_payslip_row_editable ();

CREATE TRIGGER enforce_payslip_row_editable
BEFORE INSERT OR UPDATE OR DELETE ON payroll.organization_contributions FOR EACH ROW
EXECUTE FUNCTION payroll.check_payslip_row_editable ();

CREATE TRIGGER enforce_payslip_row_editable
BEFORE INSERT OR UPDATE OR DELETE ON payroll.individual_contributions FOR EACH ROW
EXECUTE FUNCTION payroll.check_payslip_row_editable ();

CREATE TRIGGER enforce_payslip_row_editable
BEFORE INSERT OR UPDATE OR DELETE ON payroll.statutory_admin_costs FOR EACH ROW
EXECUTE FUNCTION payroll.check_payslip_row_editable ();
