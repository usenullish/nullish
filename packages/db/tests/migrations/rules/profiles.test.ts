import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { envDbUrl } from "@usenullish/nullish-env";
import { assertNonNullish } from "@usenullish/nullish-common";
import { DbSchema } from "@usenullish/nullish-schema/db";
import {
  causeMessage,
  clients,
  createClient,
  createOrganization,
  resetDb,
  seedUsers,
} from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const profiles = DbSchema.Billing.Profiles.ProfilesSchema;

describe("billing.profiles", () => {
  let organizationId: string;
  let clientId: string;

  const insertProfile = ({
    name = "Website",
    ...rest
  }: Partial<Pick<typeof profiles.$inferInsert, "name" | "paymentTermDays">> = {}) =>
    db
      .insert(profiles)
      .values({ organizationId, clientId, name, ...rest })
      .returning();

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  beforeEach(async () => {
    organizationId = await createOrganization(db);
    clientId = await createClient(db, organizationId);
  });

  test("accepts a profile with only a name", async () => {
    const [row] = await insertProfile();
    assertNonNullish(row);

    const { name, accountId, paymentTermDays, vatRateId, bankRelationId } = row;

    expect({ name, accountId, paymentTermDays, vatRateId, bankRelationId }).toEqual({
      name: "Website",
      accountId: null,
      paymentTermDays: null,
      vatRateId: null,
      bankRelationId: null,
    });
  });

  test("accepts several profiles for a client", async () => {
    await insertProfile({ name: "Website" });
    await insertProfile({ name: "Maintenance" });

    const rows = await db.select().from(profiles).where(eq(profiles.clientId, clientId));

    expect(rows.map(({ name }) => name).sort()).toEqual(["Maintenance", "Website"]);
  });

  test("rejects a blank name", async () => {
    const error = await insertProfile({ name: "  " }).catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("profiles_name_not_blank");
  });

  test("accepts a payment term of zero days", async () => {
    const [row] = await insertProfile({ paymentTermDays: 0 });

    expect(row?.paymentTermDays).toBe(0);
  });

  test("rejects a negative payment term", async () => {
    const error = await insertProfile({ paymentTermDays: -1 }).catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("profiles_payment_term_days_non_negative");
  });

  test("deletes the profiles with their client", async () => {
    await insertProfile();

    await db.delete(clients).where(eq(clients.id, clientId));

    const rows = await db.select().from(profiles).where(eq(profiles.clientId, clientId));

    expect(rows).toEqual([]);
  });
});
