-- Which wage dates a payslip covers.
--
-- A monthly or one-time wage: the dates of the payslip. E.g. the March payslip covers 1 to 31 March.
--
-- A yearly wage is paid at the end of the year, like a monthly wage at the end of the month. So only
-- the December payslip covers it, from 1 January, or the start of the employment if later, to
-- 31 December. If the employment ends before December, its last payslip covers it instead, until the
-- last day. Every other payslip covers none of it.
CREATE OR REPLACE FUNCTION payroll.payslip_wage_days (
  payslip payroll.payslips,
  wage_recurrence payroll.wage_recurrence_v2
) RETURNS daterange AS $$
  SELECT CASE
    WHEN wage_recurrence = 'yearly' THEN CASE
      WHEN extract(month FROM payslip.start_on) = 12 OR employments.end_on <= payslip.end_on THEN daterange(
        greatest(date_trunc('year', payslip.start_on)::date, employments.start_on),
        payslip.end_on,
        '[]'
      )
      ELSE 'empty'::daterange
    END
    ELSE daterange(payslip.start_on, payslip.end_on, '[]')
  END
  FROM payroll.employments
  WHERE employments.id = payslip.employment_id;
$$ LANGUAGE sql STABLE;
