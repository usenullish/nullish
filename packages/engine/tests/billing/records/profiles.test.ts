import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { InvalidArrayLengthError } from "@usenullish/nullish-common";
import { AccountType } from "@usenullish/nullish-schema/db";
import { DbCollectionProfiles, DbProfiles } from "../../../src/billing/records/profiles";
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

describe("profiles", () => {
  let orgId: string;
  let store: DbProfiles;
  let collectionStore: DbCollectionProfiles;
  let clientId: string;
  let profileId: string;
  let siblingProfileId: string;
  let otherClientId: string;
  let otherProfileId: string;

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);

    orgId = await createOrganization(db, TEST_USER_ID);
    const otherOrgId = await createOrganization(db, TEST_OTHER_USER_ID);

    clientId = await createClient(db, orgId);
    const siblingClientId = await createClient(db, orgId);
    otherClientId = await createClient(db, otherOrgId);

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
      const result = await store.find({ pKey: profileId });

      if (result.status === "error") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.result?.id).toBe(profileId);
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

  describe("update", () => {
    test("applies the change and bumps the version", async () => {
      const created = await collectionStore.insert({
        values: { name: "Before", paymentTermDays: 10 },
      });

      if (created.status === "error") {
        expect(true).toBeFalse();
        return;
      }

      const result = await store.update({
        pKey: created.result.id,
        values: { version: created.result.version, name: "After" },
      });

      if (result.status === "error") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.result.name).toBe("After");
      expect(result.result.paymentTermDays).toBe(10);
      expect(result.result.version).toBe(2);
    });

    test("clears an optional field", async () => {
      const created = await collectionStore.insert({
        values: { name: "Clear", paymentTermDays: 10 },
      });

      if (created.status === "error") {
        expect(true).toBeFalse();
        return;
      }

      const result = await store.update({
        pKey: created.result.id,
        values: { version: created.result.version, paymentTermDays: null },
      });

      if (result.status === "error") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.result.paymentTermDays).toBeNull();
    });

    test("returns an error Result on a stale version", async () => {
      const result = await store.update({
        pKey: profileId,
        values: { version: 999, name: "Nope" },
      });

      expect(result.status).toBe("error");
    });

    test("errors with InvalidArrayLengthError for a profile of another organization", async () => {
      const result = await store.update({
        pKey: otherProfileId,
        values: { version: 1, name: "Intruder" },
      });

      if (result.status === "success") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.err).toBeInstanceOf(InvalidArrayLengthError);
    });

    test("errors with InvalidArrayLengthError when the id matches nothing", async () => {
      const result = await store.update({
        pKey: TEST_MISSING_ID,
        values: { version: 1, name: "Ghost" },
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
      const result = await collectionStore.list({
        pagination: { limit: 100, offset: 0 },
        sort: { field: "name", direction: "asc" },
      });

      if (result.status === "error") {
        expect(true).toBeFalse();
        return;
      }

      const ids = result.result.data.map(({ id }) => id);

      expect(ids).toContain(profileId);
      expect(ids).not.toContain(siblingProfileId);
      expect(ids).not.toContain(otherProfileId);
    });
  });

  describe("insert", () => {
    test("stores a profile with only a name", async () => {
      const result = await collectionStore.insert({ values: { name: "Website" } });

      if (result.status === "error") {
        expect(true).toBeFalse();
        return;
      }

      const { name, accountId, paymentTermDays, vatRateId, bankRelationId, version } =
        result.result;

      expect({ name, accountId, paymentTermDays, vatRateId, bankRelationId, version }).toEqual({
        name: "Website",
        accountId: null,
        paymentTermDays: null,
        vatRateId: null,
        bankRelationId: null,
        version: 1,
      });
    });

    test("stores the account of a profile", async () => {
      const accountId = await leafAccountId(db, orgId, AccountType.INCOME);

      const result = await collectionStore.insert({ values: { name: "Hosting", accountId } });

      if (result.status === "error") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.result.accountId).toBe(accountId);
    });

    test("returns an error Result for a client of another organization", async () => {
      const result = await DbCollectionProfiles.create({
        db,
        userId: TEST_USER_ID,
        foreignKeyId: otherClientId,
      }).insert({ values: { name: "Intruder" } });

      expect(result.status).toBe("error");
    });
  });

  describe("delete", () => {
    test("deletes a profile and returns it", async () => {
      const deletableId = await createProfile(db, clientId);

      const result = await store.delete({ pKey: deletableId });

      if (result.status === "error") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.result?.id).toBe(deletableId);
      expect(await store.find({ pKey: deletableId })).toEqual({
        status: "success",
        result: undefined,
      });
    });

    test("resolves to undefined and keeps a profile of another organization", async () => {
      const result = await store.delete({ pKey: otherProfileId });

      expect(result).toEqual({ status: "success", result: undefined });

      const found = await DbProfiles.create({
        db,
        userId: TEST_OTHER_USER_ID,
      }).find({ pKey: otherProfileId });

      if (found.status === "error") {
        expect(true).toBeFalse();
        return;
      }

      expect(found.result?.id).toBe(otherProfileId);
    });

    test("resolves to undefined when nothing matches", async () => {
      const result = await store.delete({ pKey: TEST_MISSING_ID });

      expect(result).toEqual({ status: "success", result: undefined });
    });
  });
});
