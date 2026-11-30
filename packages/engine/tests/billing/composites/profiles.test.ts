import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { assertNonNullish, InvalidArrayLengthError, type Result } from "@usenullish/nullish-common";
import type { Composites } from "@usenullish/nullish-schema/composites";
import { AccountType, SystemAccountPurpose } from "@usenullish/nullish-schema/db";
import { DbCollectionProfiles, DbProfiles } from "../../../src/billing/composites/profiles";
import { envDbUrl } from "@usenullish/nullish-env";
import {
  createClient,
  createOrganization,
  createProfile,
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

describe("profiles", () => {
  let orgId: string;
  let store: DbProfiles;
  let collectionStore: DbCollectionProfiles;
  let clientId: string;
  let profileId: string;
  let siblingProfileId: string;
  let otherClientId: string;
  let otherProfileId: string;
  let accountId: string;

  const insertFullProfile = async (): Promise<Composites["Profiles"]["Select"]> =>
    assertSuccess(
      await collectionStore.insert({
        values: {
          profile: { name: "Full" },
          settings: { paymentTermDays: 10 },
          accounts: [{ accountId, purpose: SystemAccountPurpose.DEFAULT_INCOME }],
        },
      }),
    );

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);

    orgId = await createOrganization(db, TEST_USER_ID);
    const otherOrgId = await createOrganization(db, TEST_OTHER_USER_ID);

    clientId = await createClient(db, orgId);
    const siblingClientId = await createClient(db, orgId);
    otherClientId = await createClient(db, otherOrgId);

    accountId = await leafAccountId(db, orgId, AccountType.INCOME);

    store = DbProfiles.create({ db, userId: TEST_USER_ID });
    collectionStore = DbCollectionProfiles.create({
      db,
      userId: TEST_USER_ID,
      foreignKeyId: clientId,
    });

    profileId = await createProfile(db, clientId);
    siblingProfileId = await createProfile(db, siblingClientId);
    otherProfileId = await createProfile(db, otherClientId);
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  describe("findById", () => {
    test("returns the profile of the caller's client", async () => {
      const found = assertSuccess(await store.find({ pKey: profileId }));

      expect(found?.profile.id).toBe(profileId);
    });

    test("returns no settings and no accounts when the profile has none", async () => {
      const found = assertSuccess(await store.find({ pKey: profileId }));

      expect(found?.settings).toBeNull();
      expect(found?.accounts).toEqual([]);
    });

    test("returns the settings and the accounts of the profile", async () => {
      const created = await insertFullProfile();

      const found = assertSuccess(await store.find({ pKey: created.profile.id }));

      expect(found).toEqual(created);
    });

    test("resolves to undefined for a profile of another organization", async () => {
      const result = await store.find({ pKey: otherProfileId });

      expect(result).toEqual({ status: "success", result: undefined });
    });

    test("resolves to undefined when nothing matches", async () => {
      const result = await store.find({ pKey: TEST_MISSING_ID });

      expect(result).toEqual({ status: "success", result: undefined });
    });
  });

  describe("insert", () => {
    test("stores a profile with only a name", async () => {
      const { profile, settings, accounts } = assertSuccess(
        await collectionStore.insert({
          values: { profile: { name: "Standard" }, settings: null, accounts: [] },
        }),
      );

      expect(profile.name).toBe("Standard");
      expect(profile.version).toBe(1);
      expect(settings).toBeNull();
      expect(accounts).toEqual([]);
    });

    test("stores the settings and the accounts of a profile", async () => {
      const { profile, settings, accounts } = await insertFullProfile();

      expect(settings?.profileId).toBe(profile.id);
      expect(settings?.paymentTermDays).toBe(10);
      expect(settings?.vatRateId).toBeNull();
      expect(settings?.bankRelationId).toBeNull();

      expect(accounts).toHaveLength(1);
      expect(accounts[0]?.profileId).toBe(profile.id);
      expect(accounts[0]?.accountId).toBe(accountId);
      expect(accounts[0]?.purpose).toBe(SystemAccountPurpose.DEFAULT_INCOME);
    });

    test("stores nothing when an account is rejected", async () => {
      const expenseAccountId = await leafAccountId(db, orgId, AccountType.EXPENSE);

      const result = await collectionStore.insert({
        values: {
          profile: { name: "Rejected" },
          settings: { paymentTermDays: 10 },
          accounts: [{ accountId: expenseAccountId, purpose: SystemAccountPurpose.DEFAULT_INCOME }],
        },
      });

      expect(result.status).toBe("error");

      const { data } = assertSuccess(
        await collectionStore.list({
          pagination: { limit: 100, offset: 0 },
          sort: { field: "name", direction: "asc" },
        }),
      );

      expect(data.map(({ profile: { name } }) => name)).not.toContain("Rejected");
    });

    test("returns an error Result for a client of another organization", async () => {
      const result = await DbCollectionProfiles.create({
        db,
        userId: TEST_USER_ID,
        foreignKeyId: otherClientId,
      }).insert({ values: { profile: { name: "Intruder" }, settings: null, accounts: [] } });

      expect(result.status).toBe("error");
    });
  });

  describe("update", () => {
    let created: Composites["Profiles"]["Select"];

    beforeEach(async () => {
      created = await insertFullProfile();
    });

    const keptSettings = () => {
      assertNonNullish(created.settings);

      const { id, version, paymentTermDays } = created.settings;

      return { id, version, paymentTermDays };
    };

    const keptAccounts = () =>
      created.accounts.map(({ id, accountId, purpose, version }) => ({
        id,
        accountId,
        purpose,
        version,
      }));

    test("applies the changes and bumps the versions", async () => {
      const { profile, settings, accounts } = assertSuccess(
        await store.update({
          pKey: created.profile.id,
          values: {
            profile: { version: created.profile.version, name: "After" },
            settings: { ...keptSettings(), paymentTermDays: 60 },
            accounts: keptAccounts(),
          },
        }),
      );

      expect(profile.name).toBe("After");
      expect(profile.version).toBe(2);
      expect(settings?.paymentTermDays).toBe(60);
      expect(settings?.version).toBe(2);
      expect(accounts).toHaveLength(1);
      expect(accounts[0]?.id).toBe(created.accounts[0]?.id);
      expect(accounts[0]?.version).toBe(2);
    });

    test("clears an optional setting", async () => {
      const { settings } = assertSuccess(
        await store.update({
          pKey: created.profile.id,
          values: {
            profile: { version: created.profile.version },
            settings: { ...keptSettings(), paymentTermDays: null },
            accounts: keptAccounts(),
          },
        }),
      );

      expect(settings?.paymentTermDays).toBeNull();
    });

    test("deletes the settings and the accounts that are left out", async () => {
      assertSuccess(
        await store.update({
          pKey: created.profile.id,
          values: {
            profile: { version: created.profile.version },
            settings: null,
            accounts: [],
          },
        }),
      );

      const found = assertSuccess(await store.find({ pKey: created.profile.id }));

      expect(found?.settings).toBeNull();
      expect(found?.accounts).toEqual([]);
    });

    test("adds settings and accounts to a profile without any", async () => {
      const { profile } = assertSuccess(
        await collectionStore.insert({
          values: { profile: { name: "Empty" }, settings: null, accounts: [] },
        }),
      );

      const { settings, accounts } = assertSuccess(
        await store.update({
          pKey: profile.id,
          values: {
            profile: { version: profile.version },
            settings: { paymentTermDays: 45 },
            accounts: [{ accountId, purpose: SystemAccountPurpose.DEFAULT_INCOME }],
          },
        }),
      );

      expect(settings?.paymentTermDays).toBe(45);
      expect(accounts.map((account) => account.accountId)).toEqual([accountId]);
    });

    test("replaces the settings by new ones", async () => {
      const { settings } = assertSuccess(
        await store.update({
          pKey: created.profile.id,
          values: {
            profile: { version: created.profile.version },
            settings: { paymentTermDays: 45 },
            accounts: keptAccounts(),
          },
        }),
      );

      expect(settings?.id).not.toBe(created.settings?.id);
      expect(settings?.paymentTermDays).toBe(45);
    });

    test("errors with InvalidArrayLengthError for the settings of another profile", async () => {
      const { profile } = assertSuccess(
        await collectionStore.insert({
          values: { profile: { name: "Other" }, settings: null, accounts: [] },
        }),
      );

      const result = await store.update({
        pKey: profile.id,
        values: {
          profile: { version: profile.version },
          settings: keptSettings(),
          accounts: [],
        },
      });

      if (result.status === "success") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.err).toBeInstanceOf(InvalidArrayLengthError);
    });

    test("replaces an account by a new one with the same purpose", async () => {
      const { accounts } = assertSuccess(
        await store.update({
          pKey: created.profile.id,
          values: {
            profile: { version: created.profile.version },
            settings: keptSettings(),
            accounts: [{ accountId, purpose: SystemAccountPurpose.DEFAULT_INCOME }],
          },
        }),
      );

      expect(accounts).toHaveLength(1);
      expect(accounts[0]?.id).not.toBe(created.accounts[0]?.id);
    });

    test("returns an error Result on a stale profile version", async () => {
      const result = await store.update({
        pKey: created.profile.id,
        values: {
          profile: { version: 999, name: "Nope" },
          settings: keptSettings(),
          accounts: keptAccounts(),
        },
      });

      expect(result.status).toBe("error");
    });

    test("changes nothing on a stale settings version", async () => {
      const result = await store.update({
        pKey: created.profile.id,
        values: {
          profile: { version: created.profile.version, name: "Nope" },
          settings: { ...keptSettings(), version: 999 },
          accounts: keptAccounts(),
        },
      });

      expect(result.status).toBe("error");

      const found = assertSuccess(await store.find({ pKey: created.profile.id }));

      expect(found).toEqual(created);
    });

    test("changes nothing on a stale account version", async () => {
      const result = await store.update({
        pKey: created.profile.id,
        values: {
          profile: { version: created.profile.version, name: "Nope" },
          settings: keptSettings(),
          accounts: keptAccounts().map((account) => ({ ...account, version: 999 })),
        },
      });

      expect(result.status).toBe("error");

      const found = assertSuccess(await store.find({ pKey: created.profile.id }));

      expect(found).toEqual(created);
    });

    test("errors with InvalidArrayLengthError for an account of another profile", async () => {
      const { profile } = assertSuccess(
        await collectionStore.insert({
          values: { profile: { name: "Other" }, settings: null, accounts: [] },
        }),
      );

      const result = await store.update({
        pKey: profile.id,
        values: {
          profile: { version: profile.version },
          settings: null,
          accounts: keptAccounts(),
        },
      });

      if (result.status === "success") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.err).toBeInstanceOf(InvalidArrayLengthError);
    });

    test.each([
      { title: "a profile of another organization", pKey: () => otherProfileId },
      { title: "an id that matches nothing", pKey: () => TEST_MISSING_ID },
    ])("errors with InvalidArrayLengthError for $title", async ({ pKey }) => {
      const result = await store.update({
        pKey: pKey(),
        values: { profile: { version: 1, name: "Ghost" }, settings: null, accounts: [] },
      });

      if (result.status === "success") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.err).toBeInstanceOf(InvalidArrayLengthError);
    });
  });

  describe("list", () => {
    test("returns only the profiles of the parent client", async () => {
      const { data } = assertSuccess(
        await collectionStore.list({
          pagination: { limit: 100, offset: 0 },
          sort: { field: "name", direction: "asc" },
        }),
      );

      const ids = data.map(({ profile: { id } }) => id);

      expect(ids).toContain(profileId);
      expect(ids).not.toContain(siblingProfileId);
      expect(ids).not.toContain(otherProfileId);
    });

    test("returns each profile with its own settings and accounts", async () => {
      const created = await insertFullProfile();

      const { data } = assertSuccess(
        await collectionStore.list({
          pagination: { limit: 100, offset: 0 },
          sort: { field: "name", direction: "asc" },
        }),
      );

      expect(data.find(({ profile: { id } }) => id === created.profile.id)).toEqual(created);

      const empty = data.find(({ profile: { id } }) => id === profileId);

      expect(empty?.settings).toBeNull();
      expect(empty?.accounts).toEqual([]);
    });

    test("returns nothing for a client of another organization", async () => {
      const { data } = assertSuccess(
        await DbCollectionProfiles.create({
          db,
          userId: TEST_USER_ID,
          foreignKeyId: otherClientId,
        }).list({
          pagination: { limit: 100, offset: 0 },
          sort: { field: "name", direction: "asc" },
        }),
      );

      expect(data).toEqual([]);
    });
  });

  describe("delete", () => {
    test("deletes a profile and returns it with its settings and accounts", async () => {
      const created = await insertFullProfile();

      const deleted = assertSuccess(await store.delete({ pKey: created.profile.id }));

      expect(deleted).toEqual(created);
      expect(await store.find({ pKey: created.profile.id })).toEqual({
        status: "success",
        result: undefined,
      });
    });

    test("resolves to undefined and keeps a profile of another organization", async () => {
      const result = await store.delete({ pKey: otherProfileId });

      expect(result).toEqual({ status: "success", result: undefined });

      const found = assertSuccess(
        await DbProfiles.create({ db, userId: TEST_OTHER_USER_ID }).find({
          pKey: otherProfileId,
        }),
      );

      expect(found?.profile.id).toBe(otherProfileId);
    });

    test("resolves to undefined when nothing matches", async () => {
      const result = await store.delete({ pKey: TEST_MISSING_ID });

      expect(result).toEqual({ status: "success", result: undefined });
    });
  });
});
