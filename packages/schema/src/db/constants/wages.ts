/**
 * How a wage is paid: on every payslip it covers, prorated by its days (e.g. the monthly salary), or
 * once, in full, on the payslip of its day (e.g. a bonus).
 *
 * Note: In the ELM guidelines, the wages you record on an employee in advance are only the ones paid every month,
 * like the salary or the child allowance. A bonus is never recorded in advance: when you do March's payroll,
 * you add it by hand as a line on March's payslip.
 *
 * We record the bonus in advance instead, as a one-time wage, that way it survives regenerating a new draft payslip.
 */
export enum WageRecurrence {
  RECURRING = "recurring",
  ONE_TIME = "one_time",
}
