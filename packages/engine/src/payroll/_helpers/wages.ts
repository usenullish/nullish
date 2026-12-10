import { assertArrayExactlyOne } from "@usenullish/nullish-common";
import { selectMany, type Tx, updateMany } from "@usenullish/nullish-db";
import { type Db, DbSchema } from "@usenullish/nullish-schema/db";
import { type Records, RecordsSchema } from "@usenullish/nullish-schema/records";
import { eq } from "drizzle-orm";
import type { LockStrength } from "drizzle-orm/pg-core";

type SelectWage = Records["Payroll"]["Wages"]["Select"];
type InsertWage = Records["Payroll"]["Wages"]["Insert"];
type UpdateWage = Records["Payroll"]["Wages"]["Update"];

const wagesTable = DbSchema.Payroll.Wages.WagesSchema;

export const getWage = async ({
  tx,
  id,
  lock,
}: {
  tx: Tx;
  id: SelectWage["id"];
  lock?: LockStrength;
}): Promise<SelectWage> => {
  const wages = await selectMany({
    tx,
    table: wagesTable,
    schema: RecordsSchema.Payroll.WagesSchema.SelectWagesSchema,
    where: eq(wagesTable.id, id),
    lock,
  });

  assertArrayExactlyOne(wages);

  const [position] = wages;
  return position;
};

export const updateWage = async ({
  tx,
  id,
  values,
}: {
  tx: Tx;
  id: SelectWage["id"];
  values: Partial<UpdateWage>;
}): Promise<SelectWage> => {
  const wages = await updateMany<SelectWage, Db["Payroll"]["Wages"]>({
    tx,
    table: wagesTable,
    values,
    returningSchema: RecordsSchema.Payroll.WagesSchema.SelectWagesSchema,
    where: eq(wagesTable.id, id),
  });

  assertArrayExactlyOne(wages);

  const [position] = wages;
  return position;
};

export const insertWage = async ({
  tx,
  values,
}: {
  tx: Tx;
  values: InsertWage & Pick<SelectWage, "organizationId" | "employmentId">;
}): Promise<SelectWage> => {
  const wages = await tx.insert(wagesTable).values(values).returning();

  assertArrayExactlyOne(wages);

  const [position] = wages;
  return RecordsSchema.Payroll.WagesSchema.SelectWagesSchema.parse(position);
};
