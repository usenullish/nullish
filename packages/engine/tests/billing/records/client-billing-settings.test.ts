import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { InvalidArrayLengthError, type Result } from "@usenullish/nullish-common";
import { AccountType } from "@usenullish/nullish-schema/db";
import {
  DbClientBillingSettings,
  DbCollectionClientBillingSettings,
} from "../../../src/billing/records/client-billing-settings";
import { envDbUrl } from "@usenullish/nullish-env";
import {
  createClient,
  createClientBillingSettings,
  createOrganization,
  leafAccountId,
  resetDb,
  seedUsers,
  TEST_MISSING_ID,
  TEST_OTHER_USER_ID,
  TEST_USER_ID,
} from "../../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const assertSuccess = <T>(result: Result<T>): T => {
  if (result.status === "error") {
    throw result.err;
  }

  return result.result;
};

describe("client billing settings", () => {
  let orgId: string;
  let store: DbClientBillingSettings;
  let otherClientId: string;
  let otherSettingsId: string;
  let clientId: string;

  const collection = (foreignKeyId = clientId) =>
    DbCollectionClientBillingSettings.create({ db, userId: TEST_USER_ID, foreignKeyId });

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);

    orgId = await createOrganization(db, TEST_USER_ID);
    const otherOrgId = await createOrganization(db, TEST_OTHER_USER_ID);

    otherClientId = await createClient(db, otherOrgId);
    otherSettingsId = await createClientBillingSettings(db, otherClientId);

    store = DbClientBillingSettings.create({ db, userId: TEST_USER_ID });
  });

  beforeEach(async () => {
    clientId = await createClient(db, orgId);
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  describe("findById", () => {
    test("returns the settings of the caller's client", async () => {
      const settingsId = await createClientBillingSettings(db, clientId);

      const found = assertSuccess(await store.find({ pKey: settingsId }));

      expect(found?.id).toBe(settingsId);
    });

    test("resolves to undefined for the settings of another organization", async () => {
      const result = await store.find({ pKey: otherSettingsId });

      expect(result).toEqual({ status: "success", result: undefined });
    });

    test("resolves to undefined when nothing matches", async () => {
      const result = await store.find({ pKey: TEST_MISSING_ID });

      expect(result).toEqual({ status: "success", result: undefined });
    });
  });

  describe("insert", () => {
    test("stores settings without any value", async () => {
      const { paymentTermDays, vatRateId, bankRelationId, incomeAccountId, version } =
        assertSuccess(await collection().insert({ values: {} }));

      expect({ paymentTermDays, vatRateId, bankRelationId, incomeAccountId, version }).toEqual({
        paymentTermDays: null,
        vatRateId: null,
        bankRelationId: null,
        incomeAccountId: null,
        version: 1,
      });
    });

    test("stores the payment term and the income account", async () => {
      const accountId = await leafAccountId(db, orgId, AccountType.INCOME);

      const settings = assertSuccess(
        await collection().insert({ values: { paymentTermDays: 10, incomeAccountId: accountId } }),
      );

      expect(settings.paymentTermDays).toBe(10);
      expect(settings.incomeAccountId).toBe(accountId);
    });

    test("returns an error Result for second settings of a client", async () => {
      await createClientBillingSettings(db, clientId);

      const result = await collection().insert({ values: {} });

      expect(result.status).toBe("error");
    });

    test("returns an error Result for a client of another organization", async () => {
      const result = await collection(otherClientId).insert({ values: {} });

      expect(result.status).toBe("error");
    });
  });

  describe("update", () => {
    test("applies the change, keeps the rest and bumps the version", async () => {
      const accountId = await leafAccountId(db, orgId, AccountType.INCOME);

      const created = assertSuccess(
        await collection().insert({ values: { paymentTermDays: 10, incomeAccountId: accountId } }),
      );

      const updated = assertSuccess(
        await store.update({
          pKey: created.id,
          values: { version: created.version, paymentTermDays: 60 },
        }),
      );

      expect(updated.paymentTermDays).toBe(60);
      expect(updated.incomeAccountId).toBe(accountId);
      expect(updated.version).toBe(2);
    });

    test("clears a value", async () => {
      const created = assertSuccess(await collection().insert({ values: { paymentTermDays: 10 } }));

      const updated = assertSuccess(
        await store.update({
          pKey: created.id,
          values: { version: created.version, paymentTermDays: null },
        }),
      );

      expect(updated.paymentTermDays).toBeNull();
    });

    test("returns an error Result on a stale version", async () => {
      const settingsId = await createClientBillingSettings(db, clientId);

      const result = await store.update({
        pKey: settingsId,
        values: { version: 999, paymentTermDays: 60 },
      });

      expect(result.status).toBe("error");
    });

    test.each([
      { title: "the settings of another organization", pKey: () => otherSettingsId },
      { title: "an id that matches nothing", pKey: () => TEST_MISSING_ID },
    ])("errors with InvalidArrayLengthError for $title", async ({ pKey }) => {
      const result = await store.update({
        pKey: pKey(),
        values: { version: 1, paymentTermDays: 60 },
      });

      if (result.status === "success") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.err).toBeInstanceOf(InvalidArrayLengthError);
    });
  });

  describe("list", () => {
    test("returns only the settings of the parent client", async () => {
      const settingsId = await createClientBillingSettings(db, clientId);
      await createClientBillingSettings(db, await createClient(db, orgId));

      const { data } = assertSuccess(
        await collection().list({
          pagination: { limit: 100, offset: 0 },
          sort: { field: "createdAt", direction: "asc" },
        }),
      );

      expect(data.map(({ id }) => id)).toEqual([settingsId]);
    });
  });

  describe("delete", () => {
    test("deletes the settings and returns them", async () => {
      const settingsId = await createClientBillingSettings(db, clientId);

      const deleted = assertSuccess(await store.delete({ pKey: settingsId }));

      expect(deleted?.id).toBe(settingsId);
      expect(await store.find({ pKey: settingsId })).toEqual({
        status: "success",
        result: undefined,
      });
    });

    test("resolves to undefined and keeps the settings of another organization", async () => {
      const result = await store.delete({ pKey: otherSettingsId });

      expect(result).toEqual({ status: "success", result: undefined });

      const found = assertSuccess(
        await DbClientBillingSettings.create({ db, userId: TEST_OTHER_USER_ID }).find({
          pKey: otherSettingsId,
        }),
      );

      expect(found?.id).toBe(otherSettingsId);
    });

    test("resolves to undefined when nothing matches", async () => {
      const result = await store.delete({ pKey: TEST_MISSING_ID });

      expect(result).toEqual({ status: "success", result: undefined });
    });
  });
});
