import { assertArrayExactlyOne } from "@usenullish/nullish-common";
import { selectMany, type Tx } from "@usenullish/nullish-db";
import { DbSchema } from "@usenullish/nullish-schema/db";
import { type Records, RecordsSchema } from "@usenullish/nullish-schema/records";
import { eq } from "drizzle-orm";

type SelectClients = Records["Billing"]["Clients"]["Select"];

export const getClient = async ({
  tx,
  id,
}: { tx: Tx } & Pick<SelectClients, "id">): Promise<SelectClients> => {
  const clients = await selectMany({
    tx,
    table: DbSchema.Billing.Clients.ClientsSchema,
    schema: RecordsSchema.Billing.ClientsSchema.SelectClientsSchema,
    where: eq(DbSchema.Billing.Clients.ClientsSchema.id, id),
  });

  assertArrayExactlyOne(clients);

  const [client] = clients;
  return client;
};
