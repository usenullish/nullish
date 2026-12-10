import { assertArrayExactlyOne } from "@usenullish/nullish-common";
import { selectMany, type Tx, updateMany } from "@usenullish/nullish-db";
import { type Db, DbSchema } from "@usenullish/nullish-schema/db";
import { type Records, RecordsSchema } from "@usenullish/nullish-schema/records";
import { eq } from "drizzle-orm";
import type { LockStrength } from "drizzle-orm/pg-core";

type SelectPosition = Records["Payroll"]["Positions"]["Select"];
type InsertPosition = Records["Payroll"]["Positions"]["Insert"];
type UpdatePosition = Records["Payroll"]["Positions"]["Update"];

const positionsTable = DbSchema.Payroll.Employments.PositionsSchema;

export const getPosition = async ({
  tx,
  id,
  lock,
}: {
  tx: Tx;
  id: SelectPosition["id"];
  lock?: LockStrength;
}): Promise<SelectPosition> => {
  const positions = await selectMany({
    tx,
    table: positionsTable,
    schema: RecordsSchema.Payroll.EmploymentsSchema.SelectPositionsSchema,
    where: eq(positionsTable.id, id),
    lock,
  });

  assertArrayExactlyOne(positions);

  const [position] = positions;
  return position;
};

export const updatePosition = async ({
  tx,
  id,
  values,
}: {
  tx: Tx;
  id: SelectPosition["id"];
  values: Partial<UpdatePosition>;
}): Promise<SelectPosition> => {
  const positions = await updateMany<SelectPosition, Db["Payroll"]["Positions"]>({
    tx,
    table: positionsTable,
    values,
    returningSchema: RecordsSchema.Payroll.EmploymentsSchema.SelectPositionsSchema,
    where: eq(positionsTable.id, id),
  });

  assertArrayExactlyOne(positions);

  const [position] = positions;
  return position;
};

export const insertPosition = async ({
  tx,
  values,
}: {
  tx: Tx;
  values: InsertPosition & Pick<SelectPosition, "organizationId" | "employmentId">;
}): Promise<SelectPosition> => {
  const positions = await tx.insert(positionsTable).values(values).returning();

  assertArrayExactlyOne(positions);

  const [position] = positions;
  return RecordsSchema.Payroll.EmploymentsSchema.SelectPositionsSchema.parse(position);
};
