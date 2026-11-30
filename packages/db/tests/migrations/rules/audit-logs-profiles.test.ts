import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { envDbUrl } from "@usenullish/nullish-env";
import {
  createClient,
  createOrganization,
  createProfile,
  profiles,
  resetDb,
  seedUsers,
} from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const logsOf = (recordId: string) =>
  db.execute<{
    table_schema: string;
    table_name: string;
    organization_id: string;
    operation: string;
  }>(
    sql`SELECT table_schema, table_name, organization_id, operation FROM audit.logs WHERE record_id = ${recordId} ORDER BY logged_at`,
  );

describe("audit.logs of billing.profiles", () => {
  let organizationId: string;
  let profileId: string;

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);

    organizationId = await createOrganization(db);
    const clientId = await createClient(db, organizationId);

    ({ id: profileId } = await createProfile(db, organizationId, clientId));
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  test("records the creation of a profile", async () => {
    const [log] = await logsOf(profileId);

    expect(log?.table_schema).toBe("billing");
    expect(log?.table_name).toBe("profiles");
    expect(log?.organization_id).toBe(organizationId);
    expect(log?.operation).toBe("insert");
  });

  test("records a change of name", async () => {
    await db.update(profiles).set({ name: "Maintenance" }).where(eq(profiles.id, profileId));

    const logs = await logsOf(profileId);

    expect(logs.at(-1)?.operation).toBe("update");
  });

  test("records the deletion of a profile", async () => {
    await db.delete(profiles).where(eq(profiles.id, profileId));

    const logs = await logsOf(profileId);

    expect(logs.at(-1)?.operation).toBe("delete");
  });
});
