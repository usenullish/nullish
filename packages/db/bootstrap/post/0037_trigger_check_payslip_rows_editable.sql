-- The lines and the contributions of a payslip can only be added, changed or deleted while the
-- payslip is a draft.
CREATE OR REPLACE FUNCTION payroll.check_payslip_row_editable () RETURNS TRIGGER AS $$
DECLARE
payslip_status payroll.payslip_status;
BEGIN
  IF TG_OP = 'DELETE' AND NOT core.organization_exists(OLD.organization_id) THEN
    RETURN OLD;
  END IF;

  SELECT status INTO payslip_status
  FROM payroll.payslips
  WHERE id = COALESCE(NEW.payslip_id, OLD.payslip_id);

  IF payslip_status != 'draft' THEN
    RAISE EXCEPTION 'Payslip % is % and its rows cannot be modified',
      COALESCE(NEW.payslip_id, OLD.payslip_id), payslip_status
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
