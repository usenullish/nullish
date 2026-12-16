-- Only a draft salary certificate can be deleted, an issued one was handed out.
CREATE OR REPLACE FUNCTION payroll.check_salary_certificate_deletable_only_if_draft () RETURNS TRIGGER AS $$
BEGIN
  IF NOT core.organization_exists(OLD.organization_id) THEN
    RETURN OLD;
  END IF;

  IF OLD.status != 'draft' THEN
    RAISE EXCEPTION 'Salary certificate % is % and cannot be deleted', OLD.id, OLD.status
      USING ERRCODE = 'R0001';
  END IF;

  RETURN OLD;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_salary_certificate_deletable_only_if_draft
BEFORE DELETE ON payroll.salary_certificates FOR EACH ROW
EXECUTE FUNCTION payroll.check_salary_certificate_deletable_only_if_draft ();
