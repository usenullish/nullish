import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { getOrganization } from "../../src";
import { createOrganization, openTestDb, resetDb, seedUser } from "../_test-utils";

const instance = await openTestDb();
const db = instance.connection;

describe("getOrganization", () => {
  beforeAll(async () => {
    await resetDb({ db });
    await seedUser({ db });
  });

  afterAll(async () => {
    await resetDb({ db });
    await instance.close();
  });

  test("returns the organization", async () => {
    const organizationId = await createOrganization({ db });

    const organization = await db.transaction((tx) => getOrganization({ tx, id: organizationId }));

    expect(organization.id).toBe(organizationId);
    expect(organization.deletedAt).toBeNull();
  });

  test("rejects when no organization matches the id", async () => {
    await expect(
      db.transaction((tx) => getOrganization({ tx, id: crypto.randomUUID() })),
    ).rejects.toThrow();
  });
});
