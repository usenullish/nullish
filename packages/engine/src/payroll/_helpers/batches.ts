import {
  assertArrayAtMostOne,
  assertArrayExactlyOne,
  firstDayOfYearFromYear,
  isNullish,
  lastDayOfYearFromYear,
  type Option,
} from "@usenullish/nullish-common";
import {
  countMany,
  existsMany,
  type SelectManyFilterArgs,
  selectMany,
  type Tx,
  updateMany,
} from "@usenullish/nullish-db";
import { BatchStatus, DbSchema, PayslipStatus } from "@usenullish/nullish-schema/db";
import { type Records, RecordsSchema } from "@usenullish/nullish-schema/records";
import type { Composites } from "@usenullish/nullish-schema/composites";
import { and, eq, gte, isNull, lte, or, type SQL } from "drizzle-orm";
import type { LockStrength } from "drizzle-orm/pg-core";

type SelectBatch = Records["Payroll"]["Batches"]["Select"];
type BatchExchangeRate = Records["Payroll"]["BatchExchangeRates"]["Select"];
type Wage = Records["Payroll"]["Wages"]["Select"];
type StatutoryContributionRate = Records["Payroll"]["StatutoryContributionRates"]["Select"];
type FilterBatchSummaries = Composites["BatchSummaries"]["Filter"];

const batchesTable = DbSchema.Payroll.Batches.BatchesSchema;
const batchExchangeRatesTable = DbSchema.Payroll.BatchExchangeRates.BatchExchangeRatesSchema;
const wagesTable = DbSchema.Payroll.Wages.WagesSchema;
const payslipsTable = DbSchema.Payroll.Payslips.PayslipsSchema;
const statutoryRatesTable =
  DbSchema.Payroll.StatutoryContributionRates.StatutoryContributionRatesSchema;

export const getBatch = async ({
  tx,
  id,
  lock,
}: { tx: Tx; lock?: LockStrength } & Pick<SelectBatch, "id">): Promise<SelectBatch> => {
  const batches = await selectMany({
    tx,
    table: batchesTable,
    schema: RecordsSchema.Payroll.BatchesSchema.SelectBatchesSchema,
    where: eq(batchesTable.id, id),
    lock,
  });

  assertArrayExactlyOne(batches);

  const [batch] = batches;
  return batch;
};

export const findBatch = async ({
  tx,
  id,
}: { tx: Tx } & Pick<SelectBatch, "id">): Promise<Option<SelectBatch>> => {
  const batches = await selectMany({
    tx,
    table: batchesTable,
    schema: RecordsSchema.Payroll.BatchesSchema.SelectBatchesSchema,
    where: eq(batchesTable.id, id),
  });

  assertArrayAtMostOne(batches);

  const [batch] = batches;
  return batch;
};

type OrganizationBatchesArgs = { filters: Option<FilterBatchSummaries> } & Pick<
  SelectBatch,
  "organizationId"
>;

const buildOrganizationBatchesWhere = ({
  organizationId,
  filters,
}: OrganizationBatchesArgs): Option<SQL> =>
  and(
    eq(batchesTable.organizationId, organizationId),
    isNullish(filters?.status) ? undefined : eq(batchesTable.status, filters.status),
    isNullish(filters?.year)
      ? undefined
      : and(
          gte(batchesTable.startOn, firstDayOfYearFromYear(filters.year)),
          lte(batchesTable.startOn, lastDayOfYearFromYear(filters.year)),
        ),
  );

export const listBatches = async ({
  tx,
  organizationId,
  filters,
  ...queryArgs
}: { tx: Tx } & OrganizationBatchesArgs & Required<SelectManyFilterArgs>): Promise<SelectBatch[]> =>
  await selectMany({
    tx,
    table: batchesTable,
    schema: RecordsSchema.Payroll.BatchesSchema.SelectBatchesSchema,
    where: buildOrganizationBatchesWhere({ organizationId, filters }),
    ...queryArgs,
  });

export const countBatches = async ({
  tx,
  ...args
}: { tx: Tx } & OrganizationBatchesArgs): Promise<number> =>
  await countMany({
    tx,
    table: batchesTable,
    where: buildOrganizationBatchesWhere(args),
  });

export const listWageCurrencies = async ({
  tx,
  organizationId,
  batch,
}: {
  tx: Tx;
  organizationId: Wage["organizationId"];
  batch: Pick<SelectBatch, "startOn" | "endOn">;
}): Promise<Wage["currency"][]> => {
  const rows = await tx
    .selectDistinct({ currency: wagesTable.currency })
    .from(wagesTable)
    .where(
      and(
        eq(wagesTable.organizationId, organizationId),
        lte(wagesTable.startOn, batch.endOn),
        or(isNull(wagesTable.endOn), gte(wagesTable.endOn, batch.startOn)),
      ),
    );

  return rows.map(
    (row) =>
      RecordsSchema.Payroll.WagesSchema.SelectWagesSchema.pick({ currency: true }).parse(row)
        .currency,
  );
};

export const listStatutoryRateCurrencies = async ({
  tx,
  batch,
}: {
  tx: Tx;
  batch: Pick<SelectBatch, "startOn" | "endOn">;
}): Promise<StatutoryContributionRate["currency"][]> => {
  const rows = await tx
    .selectDistinct({ currency: statutoryRatesTable.currency })
    .from(statutoryRatesTable)
    .where(
      and(
        lte(statutoryRatesTable.startOn, batch.endOn),
        or(isNull(statutoryRatesTable.endOn), gte(statutoryRatesTable.endOn, batch.startOn)),
      ),
    );

  return rows.map(
    (row) =>
      RecordsSchema.Payroll.ContributionRatesSchema.SelectStatutoryContributionRatesSchema.pick({
        currency: true,
      }).parse(row).currency,
  );
};

export const listBatchExchangeRates = async ({
  tx,
  batchId,
}: {
  tx: Tx;
  batchId: BatchExchangeRate["batchId"];
}): Promise<Pick<BatchExchangeRate, "currency" | "exchangeRate">[]> => {
  const rows = await selectMany({
    tx,
    table: batchExchangeRatesTable,
    schema: RecordsSchema.Payroll.BatchExchangeRatesSchema.SelectBatchExchangeRatesSchema,
    where: eq(batchExchangeRatesTable.batchId, batchId),
  });

  return rows.map(({ currency, exchangeRate }) => ({ currency, exchangeRate }));
};

export const hasDraftPayslips = ({
  tx,
  batchId,
}: {
  tx: Tx;
  batchId: SelectBatch["id"];
}): Promise<boolean> =>
  existsMany({
    tx,
    table: payslipsTable,
    where: and(eq(payslipsTable.batchId, batchId), eq(payslipsTable.status, PayslipStatus.DRAFT)),
  });

export const issueBatch = async ({
  tx,
  id,
}: { tx: Tx } & Pick<SelectBatch, "id">): Promise<SelectBatch> => {
  const batches = await updateMany({
    tx,
    table: batchesTable,
    values: { status: BatchStatus.ISSUED },
    returningSchema: RecordsSchema.Payroll.BatchesSchema.SelectBatchesSchema,
    where: eq(batchesTable.id, id),
  });

  assertArrayExactlyOne(batches);

  const [batch] = batches;
  return batch;
};
