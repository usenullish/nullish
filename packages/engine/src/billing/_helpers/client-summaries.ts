import type { SelectManyFilterArgs, Tx } from "@usenullish/nullish-db";
import { DbSchema } from "@usenullish/nullish-schema/db";
import { type Records } from "@usenullish/nullish-schema/records";
import { type Composites, CompositesSchema } from "@usenullish/nullish-schema/composites";
import { eq } from "drizzle-orm";

type ClientSummary = Composites["ClientSummaries"]["Select"];

export const listClientSummaries = async ({
  tx,
  organizationId,
  orderBy,
  pagination: { limit, offset },
}: {
  tx: Tx;
  organizationId: Records["Billing"]["Clients"]["Select"]["organizationId"];
} & Required<SelectManyFilterArgs>): Promise<ClientSummary[]> => {
  const rows = await tx
    .select({
      client: DbSchema.Billing.Clients.ClientsSchema,
      billingSettings: DbSchema.Billing.ClientBilling.ClientBillingSettingsSchema,
    })
    .from(DbSchema.Billing.Clients.ClientsSchema)
    .leftJoin(
      DbSchema.Billing.ClientBilling.ClientBillingSettingsSchema,
      eq(
        DbSchema.Billing.ClientBilling.ClientBillingSettingsSchema.clientId,
        DbSchema.Billing.Clients.ClientsSchema.id,
      ),
    )
    .where(eq(DbSchema.Billing.Clients.ClientsSchema.organizationId, organizationId))
    .orderBy(...orderBy)
    .limit(limit)
    .offset(offset);

  return rows.map((row) =>
    CompositesSchema.ClientSummariesSchema.SelectClientSummariesSchema.parse(row),
  );
};
