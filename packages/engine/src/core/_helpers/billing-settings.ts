import type { Tx } from "@usenullish/nullish-db";
import { selectMany } from "@usenullish/nullish-db";
import { DbSchema } from "@usenullish/nullish-schema/db";
import { type Records, RecordsSchema } from "@usenullish/nullish-schema/records";
import { eq } from "drizzle-orm";
import { assertArrayExactlyOne } from "@usenullish/nullish-common";

type SelectBillingSettings = Records["Core"]["BillingSettings"]["Select"];

export const getBillingSetting = async ({
  tx,
  organizationId,
}: {
  tx: Tx;
  organizationId: Records["Billing"]["Invoices"]["Select"]["organizationId"];
}): Promise<SelectBillingSettings> => {
  const settings = await selectMany({
    tx,
    table: DbSchema.Core.Billing.BillingSettingsSchema,
    schema: RecordsSchema.Core.BillingSchema.SelectBillingSettingsSchema,
    where: eq(DbSchema.Core.Billing.BillingSettingsSchema.organizationId, organizationId),
  });

  assertArrayExactlyOne(settings);

  const [setting] = settings;
  return setting;
};
