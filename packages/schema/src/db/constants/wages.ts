/**
 * How often a wage is paid (included in a payslip):
 *
 * - MONTHLY: paid every month between its dates, prorated by its days (e.g. the salary).
 * - YEARLY: paid once a year, in December or on the last payslip of an employment ending before,
 *   prorated by its days in the year (e.g. a 13th salary).
 * - ONE_TIME: paid once, in full, in the month of its date (e.g. a bonus).
 *
 * Note: In the payroll apps ELM describes in its spec as example, the employee's record only holds what's paid every month,
 * like the salary. A bonus isn't entered there: when you do March's payroll, you type it straight
 * onto March's payslip.
 *
 * nullish doesn't let you add a wage onto a payslip. A payslip is always generated from the
 * employee's wages, so a bonus has to be entered on the employee too, as a one-time wage. That way,
 * if you delete a draft and generate it again, the bonus is still there.
 */
export enum WageRecurrence {
  MONTHLY = "monthly",
  YEARLY = "yearly",
  ONE_TIME = "one_time",
}
