import { selectMany, type Tx } from "@usenullish/nullish-db";
import { DbSchema } from "@usenullish/nullish-schema/db";
import { type Records, RecordsSchema } from "@usenullish/nullish-schema/records";
import { and, eq, inArray } from "drizzle-orm";

type EmployeeBankRelation = Records["Payroll"]["EmployeeBankRelations"]["Select"];
type Organization = Records["Core"]["Organizations"]["Select"];

const bankRelationsTable = DbSchema.Payroll.BankRelations.EmployeeBankRelationsSchema;

export const listEmployeeBankRelationsByIbans = async ({
  tx,
  organizationId,
  ibans,
}: {
  tx: Tx;
  organizationId: Organization["id"];
  ibans: [EmployeeBankRelation["iban"], ...EmployeeBankRelation["iban"][]];
}): Promise<EmployeeBankRelation[]> =>
  await selectMany({
    tx,
    table: bankRelationsTable,
    schema: RecordsSchema.Payroll.EmployeeBankRelationsSchema.SelectEmployeeBankRelationsSchema,
    where: and(
      eq(bankRelationsTable.organizationId, organizationId),
      inArray(bankRelationsTable.iban, ibans),
    ),
  });
