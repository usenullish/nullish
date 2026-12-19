-- The attributes of a salary certificate belong to its organization. Since a certificate never
-- changes organization (see check_salary_certificates_organization), this also keeps the
-- organization of its attributes immutable.
CREATE OR REPLACE FUNCTION payroll.check_salary_certificate_attributes_organization () RETURNS TRIGGER AS $$
BEGIN
  IF NEW.organization_id IS DISTINCT FROM (SELECT organization_id FROM payroll.salary_certificates WHERE id = NEW.salary_certificate_id) THEN
    RAISE EXCEPTION 'organization_id must match the parent payroll.salary_certificates (row %)', NEW.id;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_parent_organization
BEFORE INSERT OR UPDATE ON payroll.salary_certificate_attributes FOR EACH ROW
EXECUTE FUNCTION payroll.check_salary_certificate_attributes_organization ();
