-- The waiver of a year is told to the employer before the first payslip of the year and holds for
-- the whole year. It cannot be added, changed or deleted once the employment has a payslip in that
-- year: a draft is deleted first, an issued payslip keeps the year as it was paid.
-- @see Swissdec ELM 6.0.1, Richtlinien für Lohndatenverarbeitung, Kap. 8.1.1 AHV-Freibetrag
CREATE OR REPLACE FUNCTION payroll.exemption_waivers_year_has_payslip (
  waiver_employment_id uuid,
  waiver_year integer
) RETURNS boolean AS $$
  SELECT EXISTS (
    SELECT 1
    FROM payroll.payslips
    WHERE employment_id = waiver_employment_id
      AND extract(YEAR FROM start_on) = waiver_year
  );
$$ LANGUAGE sql STABLE;

CREATE OR REPLACE FUNCTION payroll.check_exemption_waivers_no_payslip () RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'DELETE' AND NOT core.organization_exists(OLD.organization_id) THEN
    RETURN OLD;
  END IF;

  IF TG_OP IN ('UPDATE', 'DELETE')
    AND payroll.exemption_waivers_year_has_payslip(OLD.employment_id, OLD.year) THEN
    RAISE EXCEPTION 'The employment has a payslip in % and its exemption waiver % cannot be modified', OLD.year, OLD.id
      USING ERRCODE = 'R0001';
  END IF;

  IF TG_OP IN ('INSERT', 'UPDATE')
    AND payroll.exemption_waivers_year_has_payslip(NEW.employment_id, NEW.year) THEN
    RAISE EXCEPTION 'The employment has a payslip in % and its exemption waiver % cannot be modified', NEW.year, NEW.id
      USING ERRCODE = 'R0001';
  END IF;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_exemption_waivers_no_payslip
BEFORE INSERT OR UPDATE OR DELETE ON payroll.exemption_waivers FOR EACH ROW
EXECUTE FUNCTION payroll.check_exemption_waivers_no_payslip ();
