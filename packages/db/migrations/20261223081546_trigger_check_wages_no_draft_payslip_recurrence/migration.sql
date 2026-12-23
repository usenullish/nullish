-- Replaces payroll.wages_overlap_draft_payslip, payroll.wages_draft_payslip_days_changed and
-- payroll.check_wages_no_draft_payslip (20261220133056_trigger_check_wages_no_draft_payslip) so that a
-- draft payslip only covers the days of a wage it pays, see payroll.payslip_wage_days, e.g. a 13th
-- salary can change while the January draft is open, but not its start while the December draft is.
CREATE OR REPLACE FUNCTION payroll.wages_overlap_draft_payslip (
  wage_employment_id uuid,
  wage_recurrence payroll.wage_recurrence_v2,
  wage_start_on date,
  wage_end_on date
) RETURNS boolean AS $$
  SELECT EXISTS (
    SELECT 1
    FROM payroll.payslips
    WHERE employment_id = wage_employment_id
      AND status = 'draft'
      AND payroll.wage_days(wage_start_on, wage_end_on) && payroll.payslip_wage_days(payslips, wage_recurrence)
  );
$$ LANGUAGE sql STABLE;

CREATE OR REPLACE FUNCTION payroll.wages_draft_payslip_days_changed (
  wage_employment_id uuid,
  wage_recurrence payroll.wage_recurrence_v2,
  old_start_on date,
  old_end_on date,
  new_start_on date,
  new_end_on date
) RETURNS boolean AS $$
  SELECT EXISTS (
    SELECT 1
    FROM payroll.payslips
    WHERE employment_id = wage_employment_id
      AND status = 'draft'
      AND payroll.wage_days(old_start_on, old_end_on) * payroll.payslip_wage_days(payslips, wage_recurrence)
        != payroll.wage_days(new_start_on, new_end_on) * payroll.payslip_wage_days(payslips, wage_recurrence)
  );
$$ LANGUAGE sql STABLE;

CREATE OR REPLACE FUNCTION payroll.check_wages_no_draft_payslip () RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'DELETE' AND NOT core.organization_exists(OLD.organization_id) THEN
    RETURN OLD;
  END IF;

  IF TG_OP = 'UPDATE'
    AND (
      NEW.employment_id,
      NEW.wage_type_id,
      NEW.recurrence,
      NEW.quantity,
      NEW.unit_price,
      NEW.currency
    ) IS NOT DISTINCT FROM (
      OLD.employment_id,
      OLD.wage_type_id,
      OLD.recurrence,
      OLD.quantity,
      OLD.unit_price,
      OLD.currency
    ) THEN
    IF payroll.wages_draft_payslip_days_changed(
      OLD.employment_id,
      OLD.recurrence,
      OLD.start_on,
      OLD.end_on,
      NEW.start_on,
      NEW.end_on
    ) THEN
      RAISE EXCEPTION 'A draft payslip covers the wage % and it cannot be modified', OLD.id
        USING ERRCODE = 'R0001';
    END IF;
  ELSE
    IF TG_OP IN ('UPDATE', 'DELETE')
      AND payroll.wages_overlap_draft_payslip(OLD.employment_id, OLD.recurrence, OLD.start_on, OLD.end_on) THEN
      RAISE EXCEPTION 'A draft payslip covers the wage % and it cannot be modified', OLD.id
        USING ERRCODE = 'R0001';
    END IF;

    IF TG_OP IN ('INSERT', 'UPDATE')
      AND payroll.wages_overlap_draft_payslip(NEW.employment_id, NEW.recurrence, NEW.start_on, NEW.end_on) THEN
      RAISE EXCEPTION 'A draft payslip covers the dates of the wage % and it cannot be modified', NEW.id
        USING ERRCODE = 'R0001';
    END IF;
  END IF;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP FUNCTION payroll.wages_overlap_draft_payslip (uuid, date, date);

DROP FUNCTION payroll.wages_draft_payslip_days_changed (uuid, date, date, date, date);
