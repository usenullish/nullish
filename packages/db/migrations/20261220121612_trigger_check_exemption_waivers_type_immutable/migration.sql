-- The type of an exemption waiver never changes. Another waiver is added instead.
CREATE OR REPLACE FUNCTION payroll.check_exemption_waivers_type_immutable () RETURNS TRIGGER AS $$
BEGIN
  IF NEW.type != OLD.type THEN
    RAISE EXCEPTION 'type cannot be changed once set (row %)', OLD.id;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_exemption_waivers_type_immutable
BEFORE UPDATE ON payroll.exemption_waivers FOR EACH ROW
EXECUTE FUNCTION payroll.check_exemption_waivers_type_immutable ();
