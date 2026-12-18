import { selectMany, type Tx } from "@usenullish/nullish-db";
import { DbSchema } from "@usenullish/nullish-schema/db";
import { type Records, RecordsSchema } from "@usenullish/nullish-schema/records";
import { inArray } from "drizzle-orm";

type Employment = Records["Payroll"]["Employments"]["Select"];

const employmentsTable = DbSchema.Payroll.Employments.EmploymentsSchema;

export const listEmployments = async ({
  tx,
  employmentIds,
}: {
  tx: Tx;
  employmentIds: Employment["id"][];
}): Promise<Employment[]> =>
  await selectMany({
    tx,
    table: employmentsTable,
    schema: RecordsSchema.Payroll.EmploymentsSchema.SelectEmploymentsSchema,
    where: inArray(employmentsTable.id, employmentIds),
  });
