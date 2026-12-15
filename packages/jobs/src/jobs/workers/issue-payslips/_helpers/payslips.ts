import { assertNonNullish } from "@usenullish/nullish-common";
import { type Tx, updateMany } from "@usenullish/nullish-db";
import { castCurrencyValue, DbSchema, PayslipStatus } from "@usenullish/nullish-schema/db";
import { type Records, RecordsSchema } from "@usenullish/nullish-schema/records";
import { and, eq, sum } from "drizzle-orm";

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

const draftsOfBatch = ({ batchId }: { batchId: Batch["id"] }) =>
  and(eq(payslipsTable.batchId, batchId), eq(payslipsTable.status, PayslipStatus.DRAFT));

export const sumLines = ({ tx, batchId }: { tx: Tx; batchId: Batch["id"] }) =>
  tx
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

export const sumStatutoryContributions = ({ tx, batchId }: { tx: Tx; batchId: Batch["id"] }) =>
  tx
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

export const sumOrganizationContributions = ({ tx, batchId }: { tx: Tx; batchId: Batch["id"] }) =>
  tx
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

export const sumIndividualContributions = ({ tx, batchId }: { tx: Tx; batchId: Batch["id"] }) =>
  tx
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

export const sumStatutoryAdminCosts = ({ tx, batchId }: { tx: Tx; batchId: Batch["id"] }) =>
  tx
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

export const sumToPay = ({ tx, batchId }: { tx: Tx; batchId: Batch["id"] }) =>
  tx
    .select({
      currency: payslipsTable.currency,
      exchangeRate: payslipsTable.exchangeRate,
      amount: castCurrencyValue(sum(payslipAggregatesTable.toPayAmount)),
    })
    .from(payslipAggregatesTable)
    .innerJoin(payslipsTable, eq(payslipsTable.id, payslipAggregatesTable.payslipId))
    .where(draftsOfBatch({ batchId }))
    .groupBy(payslipsTable.currency, payslipsTable.exchangeRate);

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
