-- An employment cannot be added to or deleted from a year whose salary certificate is issued, since
-- the certificate prints its dates. Changing them, see check_employments_salary_certificate_issued.
--
-- For example, Jane left in June 2026 and her certificate is issued: she cannot be hired again in
-- October 2026, but can in January 2027.
CREATE OR REPLACE FUNCTION payroll.check_employments_added_or_deleted_salary_certificate_issued () RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'DELETE' AND NOT core.organization_exists(OLD.organization_id) THEN
    RETURN OLD;
  END IF;

  IF EXISTS (
    SELECT 1
    FROM payroll.salary_certificates
    WHERE employee_id = COALESCE(NEW.employee_id, OLD.employee_id)
      AND status = 'issued'
      AND COALESCE(NEW.start_on, OLD.start_on) <= make_date(year, 12, 31)
      AND COALESCE(NEW.end_on, OLD.end_on, 'infinity') >= make_date(year, 1, 1)
  ) THEN
    RAISE EXCEPTION 'The employment % cannot be added or deleted in a year whose salary certificate is issued', COALESCE(NEW.id, OLD.id)
      USING ERRCODE = 'R0001';
  END IF;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_employments_added_or_deleted_salary_certificate_issued
BEFORE INSERT OR DELETE ON payroll.employments FOR EACH ROW
EXECUTE FUNCTION payroll.check_employments_added_or_deleted_salary_certificate_issued ();
