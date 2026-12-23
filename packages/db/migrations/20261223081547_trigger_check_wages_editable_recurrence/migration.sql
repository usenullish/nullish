-- Replaces payroll.wages_overlap_issued_payslip and payroll.check_wages_editable
-- (20261220133147_trigger_check_wages_editable) so that an issued payslip only covers the days of a
-- wage it paid, see payroll.payslip_wage_days, e.g. a 13th salary ended on 30 September cannot change
-- once the December payslip that paid it is issued, while the issued January payslip does not lock it.
CREATE OR REPLACE FUNCTION payroll.wages_overlap_issued_payslip (
  wage_employment_id uuid,
  wage_recurrence payroll.wage_recurrence_v2,
  wage_start_on date,
  wage_end_on date
) RETURNS boolean AS $$
  SELECT EXISTS (
    SELECT 1
    FROM payroll.payslips
    WHERE employment_id = wage_employment_id
      AND status != 'draft'
      AND payroll.wage_days(wage_start_on, wage_end_on) && payroll.payslip_wage_days(payslips, wage_recurrence)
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
  ) AND payroll.wages_overlap_issued_payslip(OLD.employment_id, OLD.recurrence, OLD.start_on, OLD.end_on) THEN
    RAISE EXCEPTION 'An issued payslip covers the wage % and it cannot be modified', OLD.id
      USING ERRCODE = 'R0001';
  END IF;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP FUNCTION payroll.wages_overlap_issued_payslip (uuid, date, date);
