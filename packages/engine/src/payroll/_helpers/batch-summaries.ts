import type { Tx } from "@usenullish/nullish-db";
import { convertToBaseCurrency, DbSchema, PayslipStatus } from "@usenullish/nullish-schema/db";
import type { Records } from "@usenullish/nullish-schema/records";
import { type Composites, CompositesSchema } from "@usenullish/nullish-schema/composites";
import { count, eq, inArray, sql, sum } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { getAccountingSetting } from "../../core/_helpers/accounting-settings";

type Batch = Records["Payroll"]["Batches"]["Select"];
type BatchSummary = Composites["BatchSummaries"]["Select"];

const PayslipsSchema = DbSchema.Payroll.Payslips.PayslipsSchema;
const PayslipLinesSchema = DbSchema.Payroll.Payslips.PayslipLinesSchema;
const AccountingSettingsSchema = DbSchema.Core.Accounting.AccountingSettingsSchema;
const CurrenciesSchema = DbSchema.Core.Currencies.CurrenciesSchema;
const BaseCurrenciesSchema = alias(DbSchema.Core.Currencies.CurrenciesSchema, "base_currencies");

const countPayslipsByStatus = ({ tx, batchIds }: { tx: Tx; batchIds: Batch["id"][] }) =>
  tx
    .select({ batchId: PayslipsSchema.batchId, status: PayslipsSchema.status, payslips: count() })
    .from(PayslipsSchema)
    .where(inArray(PayslipsSchema.batchId, batchIds))
    .groupBy(PayslipsSchema.batchId, PayslipsSchema.status);

// TODO: we will deduplicate gross and to pay on the payslips
const sumGross = ({ tx, batchIds }: { tx: Tx; batchIds: Batch["id"][] }) =>
  tx
    .select({
      batchId: PayslipsSchema.batchId,
      gross: sum(
        convertToBaseCurrency({
          amount: PayslipLinesSchema.amount,
          exchangeRate: PayslipsSchema.exchangeRate,
          decimalsShift: sql`${BaseCurrenciesSchema.decimals} - ${CurrenciesSchema.decimals}`,
        }),
      ),
    })
    .from(PayslipLinesSchema)
    .innerJoin(PayslipsSchema, eq(PayslipsSchema.id, PayslipLinesSchema.payslipId))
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
    .groupBy(PayslipsSchema.batchId);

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

  const [counts, gross, { baseCurrency }] = await Promise.all([
    countPayslipsByStatus({ tx, batchIds }),
    sumGross({ tx, batchIds }),
    getAccountingSetting({ tx, organizationId }),
  ]);

  const grossByBatchId = new Map(gross.map(({ batchId, gross }) => [batchId, gross]));

  return batches.map((batch) => {
    const batchCounts = counts.filter(({ batchId }) => batchId === batch.id);

    return CompositesSchema.BatchSummariesSchema.SelectBatchSummariesSchema.parse({
      batch,
      payslips: {
        count: batchCounts.reduce((total, { payslips }) => total + payslips, 0),
        drafts: batchCounts
          .filter(({ status }) => status === PayslipStatus.DRAFT)
          .reduce((total, { payslips }) => total + payslips, 0),
      },
      baseCurrency,
      totals: { gross: BigInt(grossByBatchId.get(batch.id) ?? 0) },
    });
  });
};
