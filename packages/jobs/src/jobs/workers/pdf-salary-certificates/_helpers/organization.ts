import { selectMany, type Tx } from "@usenullish/nullish-db";
import { type Records, RecordsSchema } from "@usenullish/nullish-schema/records";
import { DbSchema } from "@usenullish/nullish-schema/db";
import { eq } from "drizzle-orm";
import { assertArrayExactlyOne } from "@usenullish/nullish-common";

type SelectAccountingSettings = Records["Core"]["AccountingSettings"]["Select"];
type SelectOrganizations = Records["Core"]["Organizations"]["Select"];

const organizationsTable = DbSchema.Core.Organizations.OrganizationsSchema;

// TODO: duplicate engine/src/core/_helpers/organizations.ts
export const getOrganization = async ({
  tx,
  organizationId,
}: { tx: Tx } & Pick<SelectAccountingSettings, "organizationId">): Promise<SelectOrganizations> => {
  const organizations = await selectMany({
    tx,
    table: organizationsTable,
    schema: RecordsSchema.Core.OrganizationsSchema.SelectOrganizationsSchema,
    where: eq(organizationsTable.id, organizationId),
  });

  assertArrayExactlyOne(organizations);

  const [organization] = organizations;
  return organization;
};
