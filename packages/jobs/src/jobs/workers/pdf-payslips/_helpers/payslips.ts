import { selectMany, type Tx } from "@usenullish/nullish-db";
import {
  DbSchema,
  DbView,
  PayslipContributionPayer,
  PayslipContributionType,
} from "@usenullish/nullish-schema/db";
import type { Jobs } from "@usenullish/nullish-schema/jobs";
import { type Records, RecordsSchema } from "@usenullish/nullish-schema/records";
import { type Views, ViewsSchema } from "@usenullish/nullish-schema/views";
import { and, asc, eq, inArray, ne } from "drizzle-orm";

type Payload = Jobs["PdfPayslips"]["Payload"];
type Payslip = Records["Payroll"]["Payslips"]["Select"];
type PayslipAggregates = Records["Payroll"]["PayslipAggregates"]["Select"];
type PayslipLine = Records["Payroll"]["PayslipLines"]["Select"];
type PayslipContribution = Views["Payroll"]["PayslipContributions"]["Select"];
type Employment = Records["Payroll"]["Employments"]["Select"];
type EmployeeBankRelation = Records["Payroll"]["EmployeeBankRelations"]["Select"];
type WageType = Records["Payroll"]["WageTypes"]["Select"];

const payslipsTable = DbSchema.Payroll.Payslips.PayslipsSchema;
const linesTable = DbSchema.Payroll.Payslips.PayslipLinesSchema;
const aggregatesTable = DbSchema.Payroll.PayslipAggregates.PayslipAggregatesSchema;
const contributionsView = DbView.Payroll.PayslipContributions.PayslipContributionsView;
const employmentsTable = DbSchema.Payroll.Employments.EmploymentsSchema;
const bankRelationsTable = DbSchema.Payroll.BankRelations.EmployeeBankRelationsSchema;
const wageTypesTable = DbSchema.Payroll.WageTypes.WageTypesSchema;

// TODO: to be extracted in queries same as engine (engine/src/payroll/_helpers/payslips.ts:50).
export const listPayslips = ({
  tx,
  batchId,
  payslipIds,
}: { tx: Tx } & Pick<Payload, "batchId" | "payslipIds">): Promise<Payslip[]> =>
  selectMany({
    tx,
    table: payslipsTable,
    schema: RecordsSchema.Payroll.PayslipsSchema.SelectPayslipsSchema,
    where: and(eq(payslipsTable.batchId, batchId), inArray(payslipsTable.id, payslipIds)),
  });

// TODO: to be extracted in queries same as engine (engine/src/payroll/_helpers/payslip-summaries.ts:28).
export const listPayslipAggregates = ({
  tx,
  payslipIds,
}: { tx: Tx } & Pick<Payload, "payslipIds">): Promise<PayslipAggregates[]> =>
  selectMany({
    tx,
    table: aggregatesTable,
    schema: RecordsSchema.Payroll.PayslipAggregatesSchema.SelectPayslipAggregatesSchema,
    where: inArray(aggregatesTable.payslipId, payslipIds),
  });

export const listPayslipLines = ({
  tx,
  payslipIds,
}: { tx: Tx } & Pick<Payload, "payslipIds">): Promise<PayslipLine[]> =>
  selectMany({
    tx,
    table: linesTable,
    schema: RecordsSchema.Payroll.PayslipsSchema.SelectPayslipLinesSchema,
    where: inArray(linesTable.payslipId, payslipIds),
    orderBy: [asc(linesTable.createdAt), asc(linesTable.id)],
  });

export const listEmployeeContributions = ({
  tx,
  payslipIds,
}: { tx: Tx } & Pick<Payload, "payslipIds">): Promise<PayslipContribution[]> =>
  selectMany({
    tx,
    table: contributionsView,
    schema: ViewsSchema.Payroll.PayslipContributionsView.SelectPayslipContributionsView,
    where: and(
      inArray(contributionsView.payslipId, payslipIds),
      eq(contributionsView.payer, PayslipContributionPayer.EMPLOYEE),
      ne(contributionsView.type, PayslipContributionType.ADMIN_COST),
    ),
    orderBy: [asc(contributionsView.createdAt), asc(contributionsView.id)],
  });

export const listWageTypes = ({
  tx,
  wageTypeIds,
}: {
  tx: Tx;
  wageTypeIds: WageType["id"][];
}): Promise<WageType[]> =>
  selectMany({
    tx,
    table: wageTypesTable,
    schema: RecordsSchema.Payroll.WageTypesSchema.SelectWageTypesSchema,
    where: inArray(wageTypesTable.id, wageTypeIds),
  });

// TODO: to be extracted in queries same as engine (engine/src/payroll/_helpers/payslip-summaries.ts:14).
export const listEmployments = ({
  tx,
  employmentIds,
}: {
  tx: Tx;
  employmentIds: Employment["id"][];
}): Promise<Employment[]> =>
  selectMany({
    tx,
    table: employmentsTable,
    schema: RecordsSchema.Payroll.EmploymentsSchema.SelectEmploymentsSchema,
    where: inArray(employmentsTable.id, employmentIds),
  });

export const listEmployeeBankRelations = ({
  tx,
  bankRelationIds,
}: {
  tx: Tx;
  bankRelationIds: EmployeeBankRelation["id"][];
}): Promise<EmployeeBankRelation[]> =>
  selectMany({
    tx,
    table: bankRelationsTable,
    schema: RecordsSchema.Payroll.EmployeeBankRelationsSchema.SelectEmployeeBankRelationsSchema,
    where: inArray(bankRelationsTable.id, bankRelationIds),
  });
