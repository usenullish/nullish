import { selectMany, type Tx } from "@usenullish/nullish-db";
import { listEmployees, listPayslipAggregates } from "@usenullish/nullish-queries";
import { DbSchema } from "@usenullish/nullish-schema/db";
import { type Records, RecordsSchema } from "@usenullish/nullish-schema/records";
import { type Composites, CompositesSchema } from "@usenullish/nullish-schema/composites";
import { inArray } from "drizzle-orm";

type Payslip = Records["Payroll"]["Payslips"]["Select"];
type PayslipSummary = Composites["PayslipSummaries"]["Select"];

const employmentsTable = DbSchema.Payroll.Employments.EmploymentsSchema;

const listEmployments = async ({
  tx,
  employmentIds,
}: {
  tx: Tx;
  employmentIds: Payslip["employmentId"][];
}) =>
  await selectMany({
    tx,
    table: employmentsTable,
    schema: RecordsSchema.Payroll.EmploymentsSchema.SelectEmploymentsSchema,
    where: inArray(employmentsTable.id, employmentIds),
  });

export const loadPayslipSummaries = async ({
  tx,
  payslips,
}: {
  tx: Tx;
  payslips: [Payslip, ...Payslip[]];
}): Promise<PayslipSummary[]> => {
  const [employments, aggregates] = await Promise.all([
    listEmployments({ tx, employmentIds: payslips.map(({ employmentId }) => employmentId) }),
    listPayslipAggregates({ tx, payslipIds: payslips.map(({ id }) => id) }),
  ]);

  const employees = await listEmployees({
    tx,
    employeeIds: employments.map(({ employeeId }) => employeeId),
  });

  return payslips.map((payslip) => {
    const employment = employments.find(({ id }) => id === payslip.employmentId);

    return CompositesSchema.PayslipSummariesSchema.SelectPayslipSummariesSchema.parse({
      payslip,
      employee: employees.find(({ id }) => id === employment?.employeeId),
      aggregates: aggregates.find(({ payslipId }) => payslipId === payslip.id),
    });
  });
};
