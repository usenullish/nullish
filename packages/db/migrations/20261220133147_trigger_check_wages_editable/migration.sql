-- A wage covered by an issued payslip cannot change nor be deleted anymore, so that the wages keep
-- the history of what was paid. A new amount is a new wage. Its end can still be set, when the
-- change happens. While a draft payslip covers it, see check_wages_no_draft_payslip.
CREATE OR REPLACE FUNCTION payroll.wages_overlap_issued_payslip (
  wage_employment_id uuid,
  wage_start_on date,
  wage_end_on date
) RETURNS boolean AS $$
  SELECT EXISTS (
    SELECT 1
    FROM payroll.payslips
    WHERE employment_id = wage_employment_id
      AND status != 'draft'
      AND start_on <= COALESCE(wage_end_on, 'infinity')
      AND wage_start_on <= end_on
  );
$$ LANGUAGE sql STABLE;

CREATE OR REPLACE FUNCTION payroll.check_wages_editable () RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'DELETE' AND NOT core.organization_exists(OLD.organization_id) THEN
    RETURN OLD;
  END IF;

  IF (
    TG_OP = 'DELETE'
    OR NEW.employment_id IS DISTINCT FROM OLD.employment_id
    OR NEW.wage_type_id IS DISTINCT FROM OLD.wage_type_id
    OR NEW.start_on IS DISTINCT FROM OLD.start_on
    OR NEW.recurrence IS DISTINCT FROM OLD.recurrence
    OR NEW.quantity IS DISTINCT FROM OLD.quantity
    OR NEW.unit_price IS DISTINCT FROM OLD.unit_price
    OR NEW.currency IS DISTINCT FROM OLD.currency
  ) AND payroll.wages_overlap_issued_payslip(OLD.employment_id, OLD.start_on, OLD.end_on) THEN
    RAISE EXCEPTION 'An issued payslip covers the wage % and it cannot be modified', OLD.id
      USING ERRCODE = 'R0001';
  END IF;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_wages_editable
BEFORE UPDATE OR DELETE ON payroll.wages FOR EACH ROW
EXECUTE FUNCTION payroll.check_wages_editable ();
