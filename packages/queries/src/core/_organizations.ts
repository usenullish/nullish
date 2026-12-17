import { assertArrayExactlyOne } from "@usenullish/nullish-common";
import { selectMany, type Tx } from "@usenullish/nullish-db";
import { DbSchema } from "@usenullish/nullish-schema/db";
import { type Records, RecordsSchema } from "@usenullish/nullish-schema/records";
import { eq } from "drizzle-orm";
import type { LockStrength } from "drizzle-orm/pg-core";

type SelectOrganization = Records["Core"]["Organizations"]["Select"];

export const getOrganization = async ({
  tx,
  id,
  lock,
}: {
  tx: Tx;
  id: SelectOrganization["id"];
  lock?: LockStrength;
}): Promise<SelectOrganization> => {
  const organizations = await selectMany({
    tx,
    table: DbSchema.Core.Organizations.OrganizationsSchema,
    schema: RecordsSchema.Core.OrganizationsSchema.SelectOrganizationsSchema,
    where: eq(DbSchema.Core.Organizations.OrganizationsSchema.id, id),
    lock,
  });

  assertArrayExactlyOne(organizations);

  const [organization] = organizations;
  return organization;
};
