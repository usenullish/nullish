import type { Tx } from "@usenullish/nullish-db";
import { selectMany } from "@usenullish/nullish-db";
import { DbSchema } from "@usenullish/nullish-schema/db";
import { type Records, RecordsSchema } from "@usenullish/nullish-schema/records";
import { and, eq } from "drizzle-orm";
import { assertArrayAtMostOne, type Option } from "@usenullish/nullish-common";

type Invoice = Records["Billing"]["Invoices"]["Select"];
type SelectClientBillingSettings = Records["Billing"]["ClientBillingSettings"]["Select"];

export const findClientBillingSetting = async ({
  tx,
  organizationId,
  clientId,
}: { tx: Tx } & Pick<Invoice, "organizationId" | "clientId">): Promise<
  Option<SelectClientBillingSettings>
> => {
  const settings = await selectMany({
    tx,
    table: DbSchema.Billing.ClientBilling.ClientBillingSettingsSchema,
    schema: RecordsSchema.Billing.ClientBillingSchema.SelectClientBillingSettingsSchema,
    where: and(
      eq(DbSchema.Billing.ClientBilling.ClientBillingSettingsSchema.organizationId, organizationId),
      eq(DbSchema.Billing.ClientBilling.ClientBillingSettingsSchema.clientId, clientId),
    ),
  });

  assertArrayAtMostOne(settings);

  const [setting] = settings;
  return setting;
};
