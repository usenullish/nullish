import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { envDbUrl } from "@usenullish/nullish-env";
import { AccountType } from "@usenullish/nullish-schema/db";
import {
  causeMessage,
  createBankRelation,
  createClient,
  createOrganization,
  createProfile,
  createProfileSettings,
  leafAccountId,
  profileSettings,
  resetDb,
  seedUsers,
} from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const createOrganizationBankRelation = async (organizationId: string): Promise<string> => {
  const accountId = await leafAccountId(db, organizationId, AccountType.ASSET);
  return await createBankRelation(db, organizationId, { accountId });
};

describe("check_profile_settings_bank_relation", () => {
  let organizationId: string;
  let profileId: string;
  let bankRelationId: string;
  let otherBankRelationId: string;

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
    const clientId = await createClient(db, organizationId);

    ({ id: profileId } = await createProfile(db, organizationId, clientId));
    bankRelationId = await createOrganizationBankRelation(organizationId);

    const otherOrganizationId = await createOrganization(db);
    otherBankRelationId = await createOrganizationBankRelation(otherOrganizationId);
  });

  test("accepts a bank relation of the organization", async () => {
    const settings = await createProfileSettings(db, organizationId, profileId, {
      bankRelationId,
    });

    expect(settings.bankRelationId).toBe(bankRelationId);
  });

  test("rejects a bank relation of another organization", async () => {
    const error = await createProfileSettings(db, organizationId, profileId, {
      bankRelationId: otherBankRelationId,
    }).catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("does not belong to the organization");
  });

  test("rejects changing the bank relation to one of another organization", async () => {
    const { id } = await createProfileSettings(db, organizationId, profileId, { bankRelationId });

    const error = await db
      .update(profileSettings)
      .set({ bankRelationId: otherBankRelationId })
      .where(eq(profileSettings.id, id))
      .catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("does not belong to the organization");
  });

  test("allows clearing the bank relation", async () => {
    const { id } = await createProfileSettings(db, organizationId, profileId, { bankRelationId });

    const [updated] = await db
      .update(profileSettings)
      .set({ bankRelationId: null })
      .where(eq(profileSettings.id, id))
      .returning();

    expect(updated?.bankRelationId).toBeNull();
  });
});
