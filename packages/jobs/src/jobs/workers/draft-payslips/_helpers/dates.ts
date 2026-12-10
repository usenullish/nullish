import type { Records } from "@usenullish/nullish-schema/records";
import type { EmploymentToDraft } from "./drafts";

type Batch = Records["Payroll"]["Batches"]["Select"];
type Wage = Records["Payroll"]["Wages"]["Select"];
type Payslip = Records["Payroll"]["Payslips"]["Select"];

type Dates = Pick<Batch, "startOn" | "endOn">;

// The dates of the payslip. For example, given a batch from 1 to 31 March:
// - Employee works all month, then 1 to 31 March
// - Employee starts on 15 March, then 15 to 31 March
// - Employee leaves on 10 March, then 1 to 10 March
export const payslipDates = ({
  batch,
  employment,
}: {
  batch: Batch;
  employment: Pick<EmploymentToDraft["employment"], "startOn" | "endOn">;
}): Dates => intersect({ dates: batch, other: employment });

// The dates of a wage on the payslip. For a payslip from 1 to 31 March and a raise on 20 March:
// - old salary: 1 to 19 March
// - new salary: 20 to 31 March
export const wageDates = ({
  payslip,
  wage,
}: {
  payslip: Payslip;
  wage: Pick<Wage, "startOn" | "endOn">;
}): Dates => intersect({ dates: payslip, other: wage });

const intersect = ({
  dates,
  other,
}: {
  dates: Dates;
  other: Pick<Dates, "startOn"> & { endOn: Dates["endOn"] | null };
}): Dates => ({
  startOn: other.startOn > dates.startOn ? other.startOn : dates.startOn,
  endOn: other.endOn === null || other.endOn > dates.endOn ? dates.endOn : other.endOn,
});
