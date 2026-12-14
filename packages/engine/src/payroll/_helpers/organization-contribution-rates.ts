import { selectMany, type Tx } from "@usenullish/nullish-db";
import { DbSchema } from "@usenullish/nullish-schema/db";
import { type Records, RecordsSchema } from "@usenullish/nullish-schema/records";
import { inArray } from "drizzle-orm";

type SelectOrganizationContributionRate =
  Records["Payroll"]["OrganizationContributionRates"]["Select"];

const ratesTable =
  DbSchema.Payroll.OrganizationContributionRates.OrganizationContributionRatesSchema;

export const listOrganizationContributionRates = async ({
  tx,
  ids,
}: {
  tx: Tx;
  ids: [SelectOrganizationContributionRate["id"], ...SelectOrganizationContributionRate["id"][]];
}): Promise<SelectOrganizationContributionRate[]> =>
  await selectMany({
    tx,
    table: ratesTable,
    schema: RecordsSchema.Payroll.ContributionRatesSchema.SelectOrganizationContributionRatesSchema,
    where: inArray(ratesTable.id, ids),
  });
