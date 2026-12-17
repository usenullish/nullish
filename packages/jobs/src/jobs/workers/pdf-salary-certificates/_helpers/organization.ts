import { selectMany, type Tx } from "@usenullish/nullish-db";
import { type Records, RecordsSchema } from "@usenullish/nullish-schema/records";
import { DbSchema } from "@usenullish/nullish-schema/db";
import { eq } from "drizzle-orm";
import { assertArrayExactlyOne } from "@usenullish/nullish-common";

type SelectAccountingSettings = Records["Core"]["AccountingSettings"]["Select"];
type SelectOrganizations = Records["Core"]["Organizations"]["Select"];

const accountingSettingsTable = DbSchema.Core.Accounting.AccountingSettingsSchema;
const organizationsTable = DbSchema.Core.Organizations.OrganizationsSchema;

// TODO: duplicated from draft-payslips/_helpers/organization.ts, refactor into a helper shared by the workers
export const getBaseCurrency = async ({
  tx,
  organizationId,
}: { tx: Tx } & Pick<SelectAccountingSettings, "organizationId">): Promise<
  SelectAccountingSettings["baseCurrency"]
> => {
  const settings = await selectMany({
    tx,
    table: accountingSettingsTable,
    schema: RecordsSchema.Core.AccountingSchema.SelectAccountingSettingsSchema.pick({
      baseCurrency: true,
    }),
    selection: { baseCurrency: accountingSettingsTable.baseCurrency },
    where: eq(accountingSettingsTable.organizationId, organizationId),
  });

  assertArrayExactlyOne(settings);

  const [{ baseCurrency }] = settings;
  return baseCurrency;
};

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
