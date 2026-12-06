-- The wages of an employment cannot be added, changed or deleted while a draft payslip of the
-- employment covers their dates, since the draft was calculated from them. The draft is deleted
-- and created again instead. A change outside of the draft, e.g. a raise from July while the June
-- draft is open, is accepted.
CREATE OR REPLACE FUNCTION payroll.wages_overlap_draft_payslip (
  wage_employment_id uuid,
  wage_start_on date,
  wage_end_on date
) RETURNS boolean AS $$
  SELECT EXISTS (
    SELECT 1
    FROM payroll.payslips
    WHERE employment_id = wage_employment_id
      AND status = 'draft'
      AND daterange(start_on, end_on, '[]') && daterange(wage_start_on, wage_end_on, '[]')
  );
$$ LANGUAGE sql STABLE;

CREATE OR REPLACE FUNCTION payroll.check_wages_no_draft_payslip () RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'DELETE' AND NOT core.organization_exists(OLD.organization_id) THEN
    RETURN OLD;
  END IF;

  IF TG_OP IN ('UPDATE', 'DELETE')
    AND payroll.wages_overlap_draft_payslip(OLD.employment_id, OLD.start_on, OLD.end_on) THEN
    RAISE EXCEPTION 'A draft payslip covers the wage % and it cannot be modified', OLD.id
      USING ERRCODE = 'R0001';
  END IF;

  IF TG_OP IN ('INSERT', 'UPDATE')
    AND payroll.wages_overlap_draft_payslip(NEW.employment_id, NEW.start_on, NEW.end_on) THEN
    RAISE EXCEPTION 'A draft payslip covers the dates of the wage % and it cannot be modified', NEW.id
      USING ERRCODE = 'R0001';
  END IF;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_wages_no_draft_payslip
BEFORE INSERT OR UPDATE OR DELETE ON payroll.wages FOR EACH ROW
EXECUTE FUNCTION payroll.check_wages_no_draft_payslip ();
