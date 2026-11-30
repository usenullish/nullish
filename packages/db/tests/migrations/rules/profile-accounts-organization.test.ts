import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { envDbUrl } from "@usenullish/nullish-env";
import { AccountType } from "@usenullish/nullish-schema/db";
import {
  causeMessage,
  createClient,
  createOrganization,
  createProfile,
  createProfileAccount,
  leafAccountId,
  profileAccounts,
  resetDb,
  seedUsers,
} from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("check_profile_accounts_organization", () => {
  let organizationId: string;
  let profileId: string;
  let accountId: string;
  let otherOrganizationId: string;
  let otherProfileId: string;
  let otherAccountId: string;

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
    accountId = await leafAccountId(db, organizationId, AccountType.INCOME);

    otherOrganizationId = await createOrganization(db);
    const otherClientId = await createClient(db, otherOrganizationId);
    ({ id: otherProfileId } = await createProfile(db, otherOrganizationId, otherClientId));
    otherAccountId = await leafAccountId(db, otherOrganizationId, AccountType.INCOME);
  });

  test("accepts an account with the organization of its profile", async () => {
    const row = await createProfileAccount(db, organizationId, profileId, { accountId });

    expect(row.organizationId).toBe(organizationId);
  });

  test("rejects an account with another organization than its profile", async () => {
    const error = await createProfileAccount(db, otherOrganizationId, profileId, {
      accountId: otherAccountId,
    }).catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("organization_id must match the parent billing.profiles");
  });

  test("rejects changing the organization of an account", async () => {
    const { id } = await createProfileAccount(db, organizationId, profileId, { accountId });

    const error = await db
      .update(profileAccounts)
      .set({ organizationId: otherOrganizationId })
      .where(eq(profileAccounts.id, id))
      .catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("organization_id must match the parent billing.profiles");
  });

  test("rejects moving an account to a profile of another organization", async () => {
    const { id } = await createProfileAccount(db, organizationId, profileId, { accountId });

    const error = await db
      .update(profileAccounts)
      .set({ profileId: otherProfileId })
      .where(eq(profileAccounts.id, id))
      .catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("organization_id must match the parent billing.profiles");
  });
});
