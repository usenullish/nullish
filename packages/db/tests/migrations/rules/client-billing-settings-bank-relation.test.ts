import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { envDbUrl } from "@usenullish/nullish-env";
import { AccountType } from "@usenullish/nullish-schema/db";
import {
  causeMessage,
  clientBillingSettings,
  createBankRelation,
  createClient,
  createClientBillingSettings,
  createOrganization,
  leafAccountId,
  resetDb,
  seedUsers,
} from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const createOrganizationBankRelation = async (organizationId: string): Promise<string> => {
  const accountId = await leafAccountId(db, organizationId, AccountType.ASSET);
  return await createBankRelation(db, organizationId, { accountId });
};

describe("check_client_billing_settings_bank_relation", () => {
  let organizationId: string;
  let clientId: string;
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
    clientId = await createClient(db, organizationId);
    bankRelationId = await createOrganizationBankRelation(organizationId);

    const otherOrganizationId = await createOrganization(db);
    otherBankRelationId = await createOrganizationBankRelation(otherOrganizationId);
  });

  test("accepts a bank relation of the organization", async () => {
    const settings = await createClientBillingSettings(db, organizationId, clientId, {
      bankRelationId,
    });

    expect(settings.bankRelationId).toBe(bankRelationId);
  });

  test("rejects a bank relation of another organization", async () => {
    const error = await createClientBillingSettings(db, organizationId, clientId, {
      bankRelationId: otherBankRelationId,
    }).catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("does not belong to the organization");
  });

  test("rejects changing the bank relation to one of another organization", async () => {
    const { id } = await createClientBillingSettings(db, organizationId, clientId, {
      bankRelationId,
    });

    const error = await db
      .update(clientBillingSettings)
      .set({ bankRelationId: otherBankRelationId })
      .where(eq(clientBillingSettings.id, id))
      .catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("does not belong to the organization");
  });

  test("allows clearing the bank relation", async () => {
    const { id } = await createClientBillingSettings(db, organizationId, clientId, {
      bankRelationId,
    });

    const [updated] = await db
      .update(clientBillingSettings)
      .set({ bankRelationId: null })
      .where(eq(clientBillingSettings.id, id))
      .returning();

    expect(updated?.bankRelationId).toBeNull();
  });
});
