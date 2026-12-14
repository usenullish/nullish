import { selectMany, type Tx } from "@usenullish/nullish-db";
import { DbSchema } from "@usenullish/nullish-schema/db";
import { type Records, RecordsSchema } from "@usenullish/nullish-schema/records";
import { type Composites, CompositesSchema } from "@usenullish/nullish-schema/composites";
import { inArray } from "drizzle-orm";

type Payslip = Records["Payroll"]["Payslips"]["Select"];
type Employment = Records["Payroll"]["Employments"]["Select"];
type PayslipSummary = Composites["PayslipSummaries"]["Select"];

const employmentsTable = DbSchema.Payroll.Employments.EmploymentsSchema;
const employeesTable = DbSchema.Payroll.Employees.EmployeesSchema;
const aggregatesTable = DbSchema.Payroll.PayslipAggregates.PayslipAggregatesSchema;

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

const listEmployees = async ({
  tx,
  employeeIds,
}: {
  tx: Tx;
  employeeIds: Employment["employeeId"][];
}) =>
  await selectMany({
    tx,
    table: employeesTable,
    schema: RecordsSchema.Payroll.EmployeesSchema.SelectEmployeesSchema,
    where: inArray(employeesTable.id, employeeIds),
  });

const listAggregates = async ({ tx, payslipIds }: { tx: Tx; payslipIds: Payslip["id"][] }) =>
  await selectMany({
    tx,
    table: aggregatesTable,
    schema: RecordsSchema.Payroll.PayslipAggregatesSchema.SelectPayslipAggregatesSchema,
    where: inArray(aggregatesTable.payslipId, payslipIds),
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
    listAggregates({ tx, payslipIds: payslips.map(({ id }) => id) }),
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
