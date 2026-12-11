-- Only a draft payslip can be deleted, an issued one is the record of what was paid.
CREATE OR REPLACE FUNCTION payroll.check_payslip_deletable_only_if_draft () RETURNS TRIGGER AS $$
BEGIN
  IF NOT core.organization_exists(OLD.organization_id) THEN
    RETURN OLD;
  END IF;

  IF OLD.status != 'draft' THEN
    RAISE EXCEPTION 'Payslip % is % and cannot be deleted', OLD.id, OLD.status
      USING ERRCODE = 'R0001';
  END IF;

  RETURN OLD;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_payslip_deletable_only_if_draft
BEFORE DELETE ON payroll.payslips FOR EACH ROW
EXECUTE FUNCTION payroll.check_payslip_deletable_only_if_draft ();
