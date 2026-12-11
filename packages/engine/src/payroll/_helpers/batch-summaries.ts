import type { Tx } from "@usenullish/nullish-db";
import { convertToBaseCurrency, DbSchema, PayslipStatus } from "@usenullish/nullish-schema/db";
import type { Records } from "@usenullish/nullish-schema/records";
import { type Composites, CompositesSchema } from "@usenullish/nullish-schema/composites";
import { count, eq, inArray, type SQLWrapper, sql, sum } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { getAccountingSetting } from "../../core/_helpers/accounting-settings";

type Batch = Records["Payroll"]["Batches"]["Select"];
type BatchSummary = Composites["BatchSummaries"]["Select"];

const PayslipsSchema = DbSchema.Payroll.Payslips.PayslipsSchema;
const PayslipAggregatesSchema = DbSchema.Payroll.PayslipAggregates.PayslipAggregatesSchema;
const AccountingSettingsSchema = DbSchema.Core.Accounting.AccountingSettingsSchema;
const CurrenciesSchema = DbSchema.Core.Currencies.CurrenciesSchema;
const BaseCurrenciesSchema = alias(DbSchema.Core.Currencies.CurrenciesSchema, "base_currencies");

const sumInBaseCurrency = (amount: SQLWrapper) =>
  sum(
    convertToBaseCurrency({
      amount,
      exchangeRate: PayslipsSchema.exchangeRate,
      decimalsShift: sql`${BaseCurrenciesSchema.decimals} - ${CurrenciesSchema.decimals}`,
    }),
  );

const aggregatePayslipsByStatus = ({ tx, batchIds }: { tx: Tx; batchIds: Batch["id"][] }) =>
  tx
    .select({
      batchId: PayslipsSchema.batchId,
      status: PayslipsSchema.status,
      payslips: count(),
      gross: sumInBaseCurrency(PayslipAggregatesSchema.grossAmount),
      toPay: sumInBaseCurrency(PayslipAggregatesSchema.toPayAmount),
    })
    .from(PayslipsSchema)
    .innerJoin(PayslipAggregatesSchema, eq(PayslipAggregatesSchema.payslipId, PayslipsSchema.id))
    .innerJoin(CurrenciesSchema, eq(CurrenciesSchema.code, PayslipsSchema.currency))
    .innerJoin(
      AccountingSettingsSchema,
      eq(AccountingSettingsSchema.organizationId, PayslipsSchema.organizationId),
    )
    .innerJoin(
      BaseCurrenciesSchema,
      eq(BaseCurrenciesSchema.code, AccountingSettingsSchema.baseCurrency),
    )
    .where(inArray(PayslipsSchema.batchId, batchIds))
    .groupBy(PayslipsSchema.batchId, PayslipsSchema.status);

export const loadBatchSummaries = async ({
  tx,
  organizationId,
  batches,
}: {
  tx: Tx;
  organizationId: Batch["organizationId"];
  batches: [Batch, ...Batch[]];
}): Promise<BatchSummary[]> => {
  const batchIds = batches.map(({ id }) => id);

  const [aggregates, { baseCurrency }] = await Promise.all([
    aggregatePayslipsByStatus({ tx, batchIds }),
    getAccountingSetting({ tx, organizationId }),
  ]);

  return batches.map((batch) => {
    const batchAggregates = aggregates.filter(({ batchId }) => batchId === batch.id);

    return CompositesSchema.BatchSummariesSchema.SelectBatchSummariesSchema.parse({
      batch,
      payslips: {
        count: batchAggregates.reduce((total, { payslips }) => total + payslips, 0),
        drafts: batchAggregates
          .filter(({ status }) => status === PayslipStatus.DRAFT)
          .reduce((total, { payslips }) => total + payslips, 0),
      },
      baseCurrency,
      totals: {
        gross: batchAggregates.reduce((total, { gross }) => total + BigInt(gross ?? 0), 0n),
        toPay: batchAggregates.reduce((total, { toPay }) => total + BigInt(toPay ?? 0), 0n),
      },
    });
  });
};
