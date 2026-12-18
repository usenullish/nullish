import { selectMany, type Tx } from "@usenullish/nullish-db";
import { assertArrayExactlyOne, nonNullish } from "@usenullish/nullish-common";
import { DbSchema, DbView } from "@usenullish/nullish-schema/db";
import { type Records, RecordsSchema } from "@usenullish/nullish-schema/records";
import { ViewsSchema } from "@usenullish/nullish-schema/views";
import { eq } from "drizzle-orm";
import * as z from "zod";
import type { PayslipStatutoryContribution } from "./drafts";

type Payslip = Records["Payroll"]["Payslips"]["Select"];
type Employment = Records["Payroll"]["Employments"]["Select"];

export type RetireeExemptionContribution = {
  contribution: PayslipStatutoryContribution;
  annualExemption: NonNullable<PayslipStatutoryContribution["rate"]["retireeAnnualExemption"]>;
};

const RetireePayslipSchema = z.strictObject({
  id: RecordsSchema.Payroll.PayslipsSchema.SelectPayslipsSchema.shape.id,
  employeeId: RecordsSchema.Payroll.EmploymentsSchema.SelectEmploymentsSchema.shape.employeeId,
  startOn: RecordsSchema.Payroll.PayslipsSchema.SelectPayslipsSchema.shape.startOn,
  endOn: RecordsSchema.Payroll.PayslipsSchema.SelectPayslipsSchema.shape.endOn,
  retiresOn: ViewsSchema.Payroll.EmployeeAgesView.SelectEmployeeAgesView.shape.retiresOn.unwrap(),
});

export type RetireePayslip = z.infer<typeof RetireePayslipSchema>;

const employmentsTable = DbSchema.Payroll.Employments.EmploymentsSchema;
const payslipsTable = DbSchema.Payroll.Payslips.PayslipsSchema;
const employeeAgesView = DbView.Payroll.EmployeeAges.EmployeeAgesView;

// The payslip with its employee and the date they retire
export const getRetireePayslip = async ({
  tx,
  payslipId,
}: {
  tx: Tx;
  payslipId: Payslip["id"];
}): Promise<RetireePayslip> => {
  const rows = await tx
    .select({
      id: payslipsTable.id,
      employeeId: employmentsTable.employeeId,
      startOn: payslipsTable.startOn,
      endOn: payslipsTable.endOn,
      retiresOn: employeeAgesView.retiresOn,
    })
    .from(payslipsTable)
    .innerJoin(employmentsTable, eq(employmentsTable.id, payslipsTable.employmentId))
    .innerJoin(employeeAgesView, eq(employeeAgesView.employeeId, employmentsTable.employeeId))
    .where(eq(payslipsTable.id, payslipId));

  assertArrayExactlyOne(rows);

  const [row] = rows;
  return RetireePayslipSchema.parse(row);
};

// The employments of the employee, to count the months they are employed
export const listEmployeeEmployments = ({
  tx,
  employeeId,
}: {
  tx: Tx;
  employeeId: Employment["employeeId"];
}): Promise<Employment[]> =>
  selectMany({
    tx,
    table: employmentsTable,
    schema: RecordsSchema.Payroll.EmploymentsSchema.SelectEmploymentsSchema,
    where: eq(employmentsTable.employeeId, employeeId),
  });

// The contributions as they are, and those of a payslip with the retiree exemption with the yearly
// exemption of their rate, from which the worker takes the exemption away
export const splitRetireeExemptionContributions = ({
  contributions,
}: {
  contributions: PayslipStatutoryContribution[];
}): [PayslipStatutoryContribution[], RetireeExemptionContribution[]] =>
  contributions.reduce<[PayslipStatutoryContribution[], RetireeExemptionContribution[]]>(
    ([withoutExemption, withExemption], contribution) => {
      const {
        hasRetireeExemption,
        rate: { retireeAnnualExemption },
      } = contribution;

      return hasRetireeExemption && nonNullish(retireeAnnualExemption)
        ? [
            withoutExemption,
            [...withExemption, { contribution, annualExemption: retireeAnnualExemption }],
          ]
        : [[...withoutExemption, contribution], withExemption];
    },
    [[], []],
  );
