import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { getContact } from "../../src";
import { createContact, createOrganization, openTestDb, resetDb, seedUser } from "../_test-utils";

const instance = await openTestDb();
const db = instance.connection;

describe("getContact", () => {
  let organizationId: string;

  const get = (contactId: string) =>
    db.transaction((tx) => getContact({ tx, organizationId, contactId }));

  beforeAll(async () => {
    await resetDb({ db });
    await seedUser({ db });

    organizationId = await createOrganization({ db });
  });

  afterAll(async () => {
    await resetDb({ db });
    await instance.close();
  });

  test("returns the contact of the id", async () => {
    const id = await createContact({ db, organizationId });
    await createContact({ db, organizationId });

    expect(await get(id)).toMatchObject({
      id,
      firstName: "Petra",
      lastName: "Meier",
      phone: "+41440000000",
    });
  });

  test("throws for an unknown id", async () => {
    await expect(get(crypto.randomUUID())).rejects.toThrow();
  });

  test("throws for a contact of another organization", async () => {
    const otherOrganizationId = await createOrganization({ db });
    const id = await createContact({ db, organizationId: otherOrganizationId });

    await expect(get(id)).rejects.toThrow();
  });
});
