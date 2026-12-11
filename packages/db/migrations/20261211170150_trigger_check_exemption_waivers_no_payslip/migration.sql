-- A waiver is told to the employer before the first payslip of a year and holds for the whole year.
-- So a year cannot be waived, or stop being waived, once the employment has a payslip in it: a
-- draft is deleted first, an issued payslip keeps the year as it was paid. E.g. a waiver from 2027
-- without end can still be revoked in December 2028 by ending it in 2028, since the payslips of 2027
-- and 2028 stay waived, but not by ending it in 2027.
-- @see Swissdec ELM 6.0.1, Richtlinien für Lohndatenverarbeitung, Kap. 8.1.1 AHV-Freibetrag
CREATE OR REPLACE FUNCTION payroll.check_exemption_waivers_no_payslip () RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'DELETE' AND NOT core.organization_exists(OLD.organization_id) THEN
    RETURN OLD;
  END IF;

  -- The payslips whose year is waived before and not after, or the other way around
  IF EXISTS (
    SELECT 1
    FROM payroll.payslips p
    WHERE p.employment_id IN (OLD.employment_id, NEW.employment_id)
      AND (
        TG_OP <> 'INSERT'
        AND p.employment_id = OLD.employment_id
        AND extract(YEAR FROM p.start_on) >= OLD.start_year
        AND extract(YEAR FROM p.start_on) <= COALESCE(OLD.end_year, 'infinity'::numeric)
      ) IS DISTINCT FROM (
        TG_OP <> 'DELETE'
        AND p.employment_id = NEW.employment_id
        AND extract(YEAR FROM p.start_on) >= NEW.start_year
        AND extract(YEAR FROM p.start_on) <= COALESCE(NEW.end_year, 'infinity'::numeric)
      )
  ) THEN
    RAISE EXCEPTION 'The exemption waiver % cannot change the years of payslips already calculated', COALESCE(NEW.id, OLD.id)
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
