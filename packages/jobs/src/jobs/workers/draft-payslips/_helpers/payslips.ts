import { assertArrayExactlyOne } from "@usenullish/nullish-common";
import { selectMany, type Tx, withOrderedInsert } from "@usenullish/nullish-db";
import { DbSchema } from "@usenullish/nullish-schema/db";
import { type Records, RecordsSchema } from "@usenullish/nullish-schema/records";
import { eq, ne, sql } from "drizzle-orm";
import type { LockStrength } from "drizzle-orm/pg-core";

type SelectBatch = Records["Payroll"]["Batches"]["Select"];
type SelectPayslip = Records["Payroll"]["Payslips"]["Select"];
type InsertPayslip = Records["Payroll"]["Payslips"]["Insert"];
type SelectPayslipLine = Records["Payroll"]["PayslipLines"]["Select"];
type InsertPayslipLine = Records["Payroll"]["PayslipLines"]["Insert"];

const payslipIndividualContributionsTable =
  DbSchema.Payroll.Payslips.PayslipIndividualContributionsSchema;

// Note: the amount is computed by the database from the individual contribution amount, see
// compute_individual_contributions_amount
export type InsertPayslipIndividualContributionValues = Omit<
  typeof payslipIndividualContributionsTable.$inferInsert,
  "id" | "amount" | "createdAt" | "updatedAt" | "version"
>;

const payslipStatutoryContributionsTable =
  DbSchema.Payroll.Payslips.PayslipStatutoryContributionsSchema;

export type InsertPayslipStatutoryContributionValues = Omit<
  typeof payslipStatutoryContributionsTable.$inferInsert,
  "id" | "amount" | "createdAt" | "updatedAt" | "version"
>;

const payslipStatutoryAdminCostsTable = DbSchema.Payroll.Payslips.PayslipStatutoryAdminCostsSchema;

export type InsertPayslipStatutoryAdminCostValues = Omit<
  typeof payslipStatutoryAdminCostsTable.$inferInsert,
  "id" | "amount" | "createdAt" | "updatedAt" | "version"
>;

const payslipOrganizationContributionsTable =
  DbSchema.Payroll.Payslips.PayslipOrganizationContributionsSchema;

export type InsertPayslipOrganizationContributionValues = Omit<
  typeof payslipOrganizationContributionsTable.$inferInsert,
  "id" | "amount" | "createdAt" | "updatedAt" | "version"
>;

export type InsertBatchExchangeRateValues = Omit<
  typeof batchExchangeRatesTable.$inferInsert,
  "id" | "createdAt" | "updatedAt" | "version"
>;

export type InsertPayslipValues = InsertPayslip & Pick<SelectPayslip, "organizationId">;
export type InsertPayslipLineValues = InsertPayslipLine &
  Pick<SelectPayslipLine, "organizationId" | "payslipId">;

const batchesTable = DbSchema.Payroll.Batches.BatchesSchema;
const batchExchangeRatesTable = DbSchema.Payroll.BatchExchangeRates.BatchExchangeRatesSchema;
const payslipsTable = DbSchema.Payroll.Payslips.PayslipsSchema;
const payslipLinesTable = DbSchema.Payroll.Payslips.PayslipLinesSchema;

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

export const upsertBatchExchangeRates = async ({
  tx,
  values,
}: {
  tx: Tx;
  values: [InsertBatchExchangeRateValues, ...InsertBatchExchangeRateValues[]];
}): Promise<void> => {
  const { batchId, currency, exchangeRate } = batchExchangeRatesTable;

  await tx
    .insert(batchExchangeRatesTable)
    .values(values)
    .onConflictDoUpdate({
      target: [batchId, currency],
      set: { exchangeRate: sql`excluded.exchange_rate` },
      // The database refuses any update once the batch has payslips, even to the same rate
      setWhere: ne(exchangeRate, sql`excluded.exchange_rate`),
    });
};

export const insertPayslips = async ({
  tx,
  values,
}: {
  tx: Tx;
  values: [InsertPayslipValues, ...InsertPayslipValues[]];
}): Promise<SelectPayslip[]> => {
  const payslips = await tx.insert(payslipsTable).values(values).returning();

  return payslips.map((payslip) =>
    RecordsSchema.Payroll.PayslipsSchema.SelectPayslipsSchema.parse(payslip),
  );
};

// The lines, then each kind of contribution, are created one after the other so that a payslip
// lists them in the order they are generated.
const withCreatedAt = withOrderedInsert;

export const insertPayslipLines = async ({
  tx,
  values,
  createdAt,
}: {
  tx: Tx;
  values: [InsertPayslipLineValues, ...InsertPayslipLineValues[]];
  createdAt: Date;
}): Promise<void> => {
  await tx.insert(payslipLinesTable).values(withCreatedAt({ values, createdAt }));
};

export const insertPayslipIndividualContributions = async ({
  tx,
  values,
  createdAt,
}: {
  tx: Tx;
  values: [
    InsertPayslipIndividualContributionValues,
    ...InsertPayslipIndividualContributionValues[],
  ];
  createdAt: Date;
}): Promise<void> => {
  await tx.insert(payslipIndividualContributionsTable).values(withCreatedAt({ values, createdAt }));
};

export const insertPayslipStatutoryContributions = async ({
  tx,
  values,
  createdAt,
}: {
  tx: Tx;
  values: [InsertPayslipStatutoryContributionValues, ...InsertPayslipStatutoryContributionValues[]];
  createdAt: Date;
}): Promise<void> => {
  await tx.insert(payslipStatutoryContributionsTable).values(withCreatedAt({ values, createdAt }));
};

export const insertPayslipStatutoryAdminCosts = async ({
  tx,
  values,
  createdAt,
}: {
  tx: Tx;
  values: [InsertPayslipStatutoryAdminCostValues, ...InsertPayslipStatutoryAdminCostValues[]];
  createdAt: Date;
}): Promise<void> => {
  await tx.insert(payslipStatutoryAdminCostsTable).values(withCreatedAt({ values, createdAt }));
};

export const insertPayslipOrganizationContributions = async ({
  tx,
  values,
  createdAt,
}: {
  tx: Tx;
  values: [
    InsertPayslipOrganizationContributionValues,
    ...InsertPayslipOrganizationContributionValues[],
  ];
  createdAt: Date;
}): Promise<void> => {
  await tx
    .insert(payslipOrganizationContributionsTable)
    .values(withCreatedAt({ values, createdAt }));
};
