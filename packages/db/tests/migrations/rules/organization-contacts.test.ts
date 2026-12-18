import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { assertNonNullish } from "@usenullish/nullish-common";
import { envDbUrl } from "@usenullish/nullish-env";
import { ContactType, DbSchema } from "@usenullish/nullish-schema/db";
import { causeMessage, createOrganization, resetDb, seedUsers } from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const contacts = DbSchema.Core.Contacts.OrganizationContactsSchema;

describe("core.contacts", () => {
  let organizationId: string;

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
  });

  const createContact = async (
    values: Partial<typeof contacts.$inferInsert> = {},
  ): Promise<typeof contacts.$inferSelect> => {
    const [contact] = await db
      .insert(contacts)
      .values({ organizationId, type: ContactType.PAYROLL, lastName: "Muster", ...values })
      .returning();
    assertNonNullish(contact);
    return contact;
  };

  test("allows several contacts of the same type", async () => {
    await createContact();
    await createContact({ lastName: "Meier" });

    const rows = await db
      .select()
      .from(contacts)
      .where(eq(contacts.organizationId, organizationId));

    expect(rows).toHaveLength(2);
  });

  test("rejects a blank last name", async () => {
    const error = await createContact({ lastName: " " }).catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("contacts_last_name_not_blank");
  });

  test("rejects changing organization_id once set", async () => {
    const { id } = await createContact();
    const otherOrganizationId = await createOrganization(db);

    const error = await db
      .update(contacts)
      .set({ organizationId: otherOrganizationId })
      .where(eq(contacts.id, id))
      .catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("organization_id cannot be changed once set");
  });

  test("increments version on an update", async () => {
    const { id, version } = await createContact();

    const [updated] = await db
      .update(contacts)
      .set({ phone: "+41440000000" })
      .where(eq(contacts.id, id))
      .returning();

    expect(updated?.version).toBe(version + 1);
  });

  test("rejects an update that sends back a stale version", async () => {
    const { id, version } = await createContact();
    await db.update(contacts).set({ phone: "+41440000000" }).where(eq(contacts.id, id));

    const error = await db
      .update(contacts)
      .set({ phone: "+41440000001", version })
      .where(eq(contacts.id, id))
      .catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("was modified concurrently");
  });

  test("records the creation, the update and the deletion in the audit logs", async () => {
    const { id } = await createContact();
    await db.update(contacts).set({ companyName: "Acme Inc." }).where(eq(contacts.id, id));
    await db.delete(contacts).where(eq(contacts.id, id));

    const logs = await db.execute<{
      table_schema: string;
      table_name: string;
      organization_id: string;
      operation: string;
    }>(
      sql`SELECT table_schema, table_name, organization_id, operation FROM audit.logs WHERE record_id = ${id} ORDER BY logged_at`,
    );

    expect(logs.map(({ operation }) => operation)).toEqual(["insert", "update", "delete"]);
    expect(logs[0]).toMatchObject({
      table_schema: "core",
      table_name: "contacts",
      organization_id: organizationId,
    });
  });
});
