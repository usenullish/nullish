import { assertNonNullish } from "@usenullish/nullish-common";
import { type Tx, updateMany } from "@usenullish/nullish-db";
import { castCurrencyValue, DbSchema, PayslipStatus } from "@usenullish/nullish-schema/db";
import { type Records, RecordsSchema } from "@usenullish/nullish-schema/records";
import { and, eq, sum } from "drizzle-orm";
import * as z from "zod";

type Batch = Records["Payroll"]["Batches"]["Select"];

const payslipsTable = DbSchema.Payroll.Payslips.PayslipsSchema;
const linesTable = DbSchema.Payroll.Payslips.PayslipLinesSchema;
const statutoryContributionsTable = DbSchema.Payroll.Payslips.PayslipStatutoryContributionsSchema;
const organizationContributionsTable =
  DbSchema.Payroll.Payslips.PayslipOrganizationContributionsSchema;
const individualContributionsTable = DbSchema.Payroll.Payslips.PayslipIndividualContributionsSchema;
const statutoryAdminCostsTable = DbSchema.Payroll.Payslips.PayslipStatutoryAdminCostsSchema;
const wageTypesTable = DbSchema.Payroll.WageTypes.WageTypesSchema;
const statutoryContributionRatesTable =
  DbSchema.Payroll.StatutoryContributionRates.StatutoryContributionRatesSchema;
const organizationContributionRatesTable =
  DbSchema.Payroll.OrganizationContributionRates.OrganizationContributionRatesSchema;
const individualContributionAmountsTable =
  DbSchema.Payroll.IndividualContributionAmounts.IndividualContributionAmountsSchema;
const payslipAggregatesTable = DbSchema.Payroll.PayslipAggregates.PayslipAggregatesSchema;
const statutoryAdminCostRatesTable =
  DbSchema.Payroll.StatutoryAdminCostRates.StatutoryAdminCostRatesSchema;

const CurrencyShape = {
  currency: RecordsSchema.Payroll.PayslipsSchema.SelectPayslipsSchema.shape.currency,
  exchangeRate: RecordsSchema.Payroll.PayslipsSchema.SelectPayslipsSchema.shape.exchangeRate,
};

const LineSumSchema = z.strictObject({
  accountId: RecordsSchema.Payroll.WageTypesSchema.SelectWageTypesSchema.shape.accountId,
  kind: RecordsSchema.Payroll.WageTypesSchema.SelectWageTypesSchema.shape.kind,
  ...CurrencyShape,
  amount: RecordsSchema.Payroll.PayslipsSchema.SelectPayslipLinesSchema.shape.amount,
});

export type LineSum = z.infer<typeof LineSumSchema>;

const StatutoryContributionSumSchema = z.strictObject({
  contribution:
    RecordsSchema.Payroll.ContributionRatesSchema.SelectStatutoryContributionRatesSchema.shape
      .contribution,
  payer: RecordsSchema.Payroll.PayslipsSchema.SelectPayslipStatutoryContributionsSchema.shape.payer,
  ...CurrencyShape,
  amount:
    RecordsSchema.Payroll.PayslipsSchema.SelectPayslipStatutoryContributionsSchema.shape.amount,
});

export type StatutoryContributionSum = z.infer<typeof StatutoryContributionSumSchema>;

const OrganizationContributionSumSchema = z.strictObject({
  contribution:
    RecordsSchema.Payroll.ContributionRatesSchema.SelectOrganizationContributionRatesSchema.shape
      .contribution,
  payer:
    RecordsSchema.Payroll.PayslipsSchema.SelectPayslipOrganizationContributionsSchema.shape.payer,
  ...CurrencyShape,
  amount:
    RecordsSchema.Payroll.PayslipsSchema.SelectPayslipOrganizationContributionsSchema.shape.amount,
});

export type OrganizationContributionSum = z.infer<typeof OrganizationContributionSumSchema>;

const IndividualContributionSumSchema = z.strictObject({
  contribution:
    RecordsSchema.Payroll.IndividualContributionAmountsSchema
      .SelectIndividualContributionAmountsSchema.shape.contribution,
  payer:
    RecordsSchema.Payroll.PayslipsSchema.SelectPayslipIndividualContributionsSchema.shape.payer,
  ...CurrencyShape,
  amount:
    RecordsSchema.Payroll.PayslipsSchema.SelectPayslipIndividualContributionsSchema.shape.amount,
});

export type IndividualContributionSum = z.infer<typeof IndividualContributionSumSchema>;

const AdminCostSumSchema = z.strictObject({
  contribution:
    RecordsSchema.Payroll.StatutoryAdminCostRatesSchema.SelectStatutoryAdminCostRatesSchema.shape
      .contribution,
  ...CurrencyShape,
  amount: RecordsSchema.Payroll.PayslipsSchema.SelectPayslipStatutoryAdminCostsSchema.shape.amount,
});

export type AdminCostSum = z.infer<typeof AdminCostSumSchema>;

const ToPaySumSchema = z.strictObject({
  ...CurrencyShape,
  amount:
    RecordsSchema.Payroll.PayslipAggregatesSchema.SelectPayslipAggregatesSchema.shape.toPayAmount,
});

export type ToPaySum = z.infer<typeof ToPaySumSchema>;

const draftsOfBatch = ({ batchId }: { batchId: Batch["id"] }) =>
  and(eq(payslipsTable.batchId, batchId), eq(payslipsTable.status, PayslipStatus.DRAFT));

export const sumLines = async ({
  tx,
  batchId,
}: {
  tx: Tx;
  batchId: Batch["id"];
}): Promise<LineSum[]> => {
  const rows = await tx
    .select({
      accountId: wageTypesTable.accountId,
      kind: wageTypesTable.kind,
      currency: payslipsTable.currency,
      exchangeRate: payslipsTable.exchangeRate,
      amount: castCurrencyValue(sum(linesTable.amount)),
    })
    .from(linesTable)
    .innerJoin(payslipsTable, eq(payslipsTable.id, linesTable.payslipId))
    .innerJoin(wageTypesTable, eq(wageTypesTable.id, linesTable.wageTypeId))
    .where(draftsOfBatch({ batchId }))
    .groupBy(
      wageTypesTable.accountId,
      wageTypesTable.kind,
      payslipsTable.currency,
      payslipsTable.exchangeRate,
    );

  return rows.map((row) => LineSumSchema.parse(row));
};

export const sumStatutoryContributions = async ({
  tx,
  batchId,
}: {
  tx: Tx;
  batchId: Batch["id"];
}): Promise<StatutoryContributionSum[]> => {
  const rows = await tx
    .select({
      contribution: statutoryContributionRatesTable.contribution,
      payer: statutoryContributionsTable.payer,
      currency: payslipsTable.currency,
      exchangeRate: payslipsTable.exchangeRate,
      amount: castCurrencyValue(sum(statutoryContributionsTable.amount)),
    })
    .from(statutoryContributionsTable)
    .innerJoin(payslipsTable, eq(payslipsTable.id, statutoryContributionsTable.payslipId))
    .innerJoin(
      statutoryContributionRatesTable,
      eq(
        statutoryContributionRatesTable.id,
        statutoryContributionsTable.statutoryContributionRateId,
      ),
    )
    .where(draftsOfBatch({ batchId }))
    .groupBy(
      statutoryContributionRatesTable.contribution,
      statutoryContributionsTable.payer,
      payslipsTable.currency,
      payslipsTable.exchangeRate,
    );

  return rows.map((row) => StatutoryContributionSumSchema.parse(row));
};

export const sumOrganizationContributions = async ({
  tx,
  batchId,
}: {
  tx: Tx;
  batchId: Batch["id"];
}): Promise<OrganizationContributionSum[]> => {
  const rows = await tx
    .select({
      contribution: organizationContributionRatesTable.contribution,
      payer: organizationContributionsTable.payer,
      currency: payslipsTable.currency,
      exchangeRate: payslipsTable.exchangeRate,
      amount: castCurrencyValue(sum(organizationContributionsTable.amount)),
    })
    .from(organizationContributionsTable)
    .innerJoin(payslipsTable, eq(payslipsTable.id, organizationContributionsTable.payslipId))
    .innerJoin(
      organizationContributionRatesTable,
      eq(
        organizationContributionRatesTable.id,
        organizationContributionsTable.organizationContributionRateId,
      ),
    )
    .where(draftsOfBatch({ batchId }))
    .groupBy(
      organizationContributionRatesTable.contribution,
      organizationContributionsTable.payer,
      payslipsTable.currency,
      payslipsTable.exchangeRate,
    );

  return rows.map((row) => OrganizationContributionSumSchema.parse(row));
};

export const sumIndividualContributions = async ({
  tx,
  batchId,
}: {
  tx: Tx;
  batchId: Batch["id"];
}): Promise<IndividualContributionSum[]> => {
  const rows = await tx
    .select({
      contribution: individualContributionAmountsTable.contribution,
      payer: individualContributionsTable.payer,
      currency: payslipsTable.currency,
      exchangeRate: payslipsTable.exchangeRate,
      amount: castCurrencyValue(sum(individualContributionsTable.amount)),
    })
    .from(individualContributionsTable)
    .innerJoin(payslipsTable, eq(payslipsTable.id, individualContributionsTable.payslipId))
    .innerJoin(
      individualContributionAmountsTable,
      eq(
        individualContributionAmountsTable.id,
        individualContributionsTable.individualContributionAmountId,
      ),
    )
    .where(draftsOfBatch({ batchId }))
    .groupBy(
      individualContributionAmountsTable.contribution,
      individualContributionsTable.payer,
      payslipsTable.currency,
      payslipsTable.exchangeRate,
    );

  return rows.map((row) => IndividualContributionSumSchema.parse(row));
};

export const sumStatutoryAdminCosts = async ({
  tx,
  batchId,
}: {
  tx: Tx;
  batchId: Batch["id"];
}): Promise<AdminCostSum[]> => {
  const rows = await tx
    .select({
      contribution: statutoryAdminCostRatesTable.contribution,
      currency: payslipsTable.currency,
      exchangeRate: payslipsTable.exchangeRate,
      amount: castCurrencyValue(sum(statutoryAdminCostsTable.amount)),
    })
    .from(statutoryAdminCostsTable)
    .innerJoin(payslipsTable, eq(payslipsTable.id, statutoryAdminCostsTable.payslipId))
    .innerJoin(
      statutoryAdminCostRatesTable,
      eq(statutoryAdminCostRatesTable.id, statutoryAdminCostsTable.statutoryAdminCostRateId),
    )
    .where(draftsOfBatch({ batchId }))
    .groupBy(
      statutoryAdminCostRatesTable.contribution,
      payslipsTable.currency,
      payslipsTable.exchangeRate,
    );

  return rows.map((row) => AdminCostSumSchema.parse(row));
};

export const sumToPay = async ({
  tx,
  batchId,
}: {
  tx: Tx;
  batchId: Batch["id"];
}): Promise<ToPaySum[]> => {
  const rows = await tx
    .select({
      currency: payslipsTable.currency,
      exchangeRate: payslipsTable.exchangeRate,
      amount: castCurrencyValue(sum(payslipAggregatesTable.toPayAmount)),
    })
    .from(payslipAggregatesTable)
    .innerJoin(payslipsTable, eq(payslipsTable.id, payslipAggregatesTable.payslipId))
    .where(draftsOfBatch({ batchId }))
    .groupBy(payslipsTable.currency, payslipsTable.exchangeRate);

  return rows.map((row) => ToPaySumSchema.parse(row));
};

export const issuePayslips = async ({
  tx,
  batchId,
}: {
  tx: Tx;
  batchId: Batch["id"];
}): Promise<void> => {
  const where = draftsOfBatch({ batchId });

  assertNonNullish(where);

  await updateMany({
    tx,
    table: payslipsTable,
    values: { status: PayslipStatus.ISSUED },
    returningSchema: RecordsSchema.Payroll.PayslipsSchema.SelectPayslipsSchema,
    where,
  });
};
