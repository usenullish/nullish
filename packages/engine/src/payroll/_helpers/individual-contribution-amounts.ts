import { assertArrayExactlyOne } from "@usenullish/nullish-common";
import { selectMany, type Tx, updateMany } from "@usenullish/nullish-db";
import { type Db, DbSchema } from "@usenullish/nullish-schema/db";
import { type Records, RecordsSchema } from "@usenullish/nullish-schema/records";
import { eq } from "drizzle-orm";
import type { LockStrength } from "drizzle-orm/pg-core";

type SelectIndividualContributionAmount =
  Records["Payroll"]["IndividualContributionAmounts"]["Select"];
type InsertIndividualContributionAmount =
  Records["Payroll"]["IndividualContributionAmounts"]["Insert"];
type UpdateIndividualContributionAmount =
  Records["Payroll"]["IndividualContributionAmounts"]["Update"];

const individualContributionAmountsTable =
  DbSchema.Payroll.IndividualContributionAmounts.IndividualContributionAmountsSchema;

export const getIndividualContributionAmount = async ({
  tx,
  id,
  lock,
}: {
  tx: Tx;
  id: SelectIndividualContributionAmount["id"];
  lock?: LockStrength;
}): Promise<SelectIndividualContributionAmount> => {
  const amounts = await selectMany({
    tx,
    table: individualContributionAmountsTable,
    schema:
      RecordsSchema.Payroll.IndividualContributionAmountsSchema
        .SelectIndividualContributionAmountsSchema,
    where: eq(individualContributionAmountsTable.id, id),
    lock,
  });

  assertArrayExactlyOne(amounts);

  const [amount] = amounts;
  return amount;
};

export const updateIndividualContributionAmount = async ({
  tx,
  id,
  values,
}: {
  tx: Tx;
  id: SelectIndividualContributionAmount["id"];
  values: Partial<UpdateIndividualContributionAmount>;
}): Promise<SelectIndividualContributionAmount> => {
  const amounts = await updateMany<
    SelectIndividualContributionAmount,
    Db["Payroll"]["IndividualContributionAmounts"]
  >({
    tx,
    table: individualContributionAmountsTable,
    values,
    returningSchema:
      RecordsSchema.Payroll.IndividualContributionAmountsSchema
        .SelectIndividualContributionAmountsSchema,
    where: eq(individualContributionAmountsTable.id, id),
  });

  assertArrayExactlyOne(amounts);

  const [amount] = amounts;
  return amount;
};

export const insertIndividualContributionAmount = async ({
  tx,
  values,
}: {
  tx: Tx;
  values: InsertIndividualContributionAmount &
    Pick<SelectIndividualContributionAmount, "organizationId" | "employmentId">;
}): Promise<SelectIndividualContributionAmount> => {
  const amounts = await tx.insert(individualContributionAmountsTable).values(values).returning();

  assertArrayExactlyOne(amounts);

  const [amount] = amounts;
  return RecordsSchema.Payroll.IndividualContributionAmountsSchema.SelectIndividualContributionAmountsSchema.parse(
    amount,
  );
};
