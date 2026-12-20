-- The attributes of a salary certificate are only editable while it is a draft. Once issued, what it
-- says cannot change anymore. When the certificate itself is deleted, it is already gone and its
-- attributes follow. When the organization is deleted, its attributes go with it, issued or not.
-- Nor can the attributes move from an issued certificate to a draft.
CREATE OR REPLACE FUNCTION payroll.check_salary_certificate_attributes_editable () RETURNS TRIGGER AS $$
DECLARE
certificate_id uuid;
BEGIN
  IF TG_OP = 'DELETE' AND NOT core.organization_exists(OLD.organization_id) THEN
    RETURN OLD;
END IF;

  SELECT id INTO certificate_id
  FROM payroll.salary_certificates
  WHERE id IN (OLD.salary_certificate_id, NEW.salary_certificate_id) AND status = 'issued'
  LIMIT 1;

  IF FOUND THEN
    RAISE EXCEPTION 'The attributes of salary certificate % cannot change once it is issued', certificate_id
      USING ERRCODE = 'R0001';
END IF;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
END IF;

RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_salary_certificate_attributes_editable
BEFORE INSERT OR UPDATE OR DELETE ON payroll.salary_certificate_attributes FOR EACH ROW
EXECUTE FUNCTION payroll.check_salary_certificate_attributes_editable ();
