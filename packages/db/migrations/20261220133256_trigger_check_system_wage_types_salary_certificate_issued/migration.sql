-- A system wage type cannot be replaced or deleted once a salary certificate of the organization is
-- issued, since every certificate reads them, e.g. without the one of the AHV, the AHV would disappear
-- from box 9.
CREATE OR REPLACE FUNCTION payroll.check_system_wage_types_salary_certificate_issued () RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'DELETE' AND NOT core.organization_exists(OLD.organization_id) THEN
    RETURN OLD;
  END IF;

  IF TG_OP = 'UPDATE'
    AND (NEW.wage_type_id, NEW.purpose) IS NOT DISTINCT FROM (OLD.wage_type_id, OLD.purpose) THEN
    RETURN NEW;
  END IF;

  IF EXISTS (
    SELECT 1 FROM payroll.salary_certificates
    WHERE organization_id = OLD.organization_id AND status = 'issued'
  ) THEN
    RAISE EXCEPTION 'System wage type % is used by an issued salary certificate and cannot be replaced or deleted', OLD.id;
  END IF;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_system_wage_types_salary_certificate_issued
BEFORE UPDATE OR DELETE ON payroll.system_wage_types FOR EACH ROW
EXECUTE FUNCTION payroll.check_system_wage_types_salary_certificate_issued ();
