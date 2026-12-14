import { deleteMany, insertMany, type Tx } from "@usenullish/nullish-db";
import { DbSchema } from "@usenullish/nullish-schema/db";
import { type Records, RecordsSchema } from "@usenullish/nullish-schema/records";
import { inArray } from "drizzle-orm";

type SelectEmploymentContribution = Records["Payroll"]["EmploymentContributions"]["Select"];
type InsertEmploymentContribution = Records["Payroll"]["EmploymentContributions"]["Insert"];

const employmentContributionsTable =
  DbSchema.Payroll.EmploymentContributions.EmploymentContributionsSchema;

export const insertEmploymentContributions = async ({
  tx,
  values,
}: {
  tx: Tx;
  values: [
    InsertEmploymentContribution &
      Pick<SelectEmploymentContribution, "organizationId" | "employmentId">,
    ...(InsertEmploymentContribution &
      Pick<SelectEmploymentContribution, "organizationId" | "employmentId">)[],
  ];
}): Promise<SelectEmploymentContribution[]> =>
  await insertMany({
    tx,
    table: employmentContributionsTable,
    returningSchema:
      RecordsSchema.Payroll.EmploymentContributionsSchema.SelectEmploymentContributionsSchema,
    values,
  });

export const deleteEmploymentContributions = async ({
  tx,
  ids,
}: {
  tx: Tx;
  ids: [SelectEmploymentContribution["id"], ...SelectEmploymentContribution["id"][]];
}): Promise<SelectEmploymentContribution[]> =>
  await deleteMany({
    tx,
    table: employmentContributionsTable,
    returningSchema:
      RecordsSchema.Payroll.EmploymentContributionsSchema.SelectEmploymentContributionsSchema,
    where: inArray(employmentContributionsTable.id, ids),
  });
