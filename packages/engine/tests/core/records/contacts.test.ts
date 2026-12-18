import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { InvalidArrayLengthError } from "@usenullish/nullish-common";
import { ContactType, DbSchema } from "@usenullish/nullish-schema/db";
import {
  DbOrganizationContacts,
  DbCollectionOrganizationContacts,
} from "../../../src/core/records/contacts";
import type { Records } from "@usenullish/nullish-schema/records";
import { envDbUrl } from "@usenullish/nullish-env";
import {
  createOrganization,
  createOrganizationContact,
  resetDb,
  seedUsers,
  TEST_MISSING_ID,
  TEST_OTHER_USER_ID,
  TEST_USER_ID,
} from "../../_test-utils";

const contacts = DbSchema.Core.Contacts.OrganizationContactsSchema;

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("organization contacts", () => {
  let orgId: string;
  let siblingOrgId: string;
  let otherOrgId: string;
  let store: DbOrganizationContacts;
  let collectionStore: DbCollectionOrganizationContacts;
  let contactId: string;
  let siblingContactId: string;
  let otherContactId: string;

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);

    orgId = await createOrganization(db, TEST_USER_ID);
    siblingOrgId = await createOrganization(db, TEST_USER_ID);
    otherOrgId = await createOrganization(db, TEST_OTHER_USER_ID);

    store = DbOrganizationContacts.create({ db, userId: TEST_USER_ID });
    collectionStore = DbCollectionOrganizationContacts.create({
      db,
      userId: TEST_USER_ID,
      foreignKeyId: orgId,
    });
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  beforeEach(async () => {
    await db.delete(contacts);
    contactId = await createOrganizationContact(db, orgId);
    siblingContactId = await createOrganizationContact(db, siblingOrgId);
    otherContactId = await createOrganizationContact(db, otherOrgId);
  });

  describe("findById", () => {
    test("returns the contact of the caller's organization", async () => {
      const result = await store.find({ pKey: contactId });

      if (result.status === "error") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.result?.id).toBe(contactId);
      expect(result.result?.organizationId).toBe(orgId);
      expect(result.result?.lastName).toBe("Test Contact");
    });

    test("returns a contact of a sibling organization of the caller", async () => {
      const result = await store.find({ pKey: siblingContactId });

      if (result.status === "error") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.result?.id).toBe(siblingContactId);
      expect(result.result?.organizationId).toBe(siblingOrgId);
    });

    test("resolves to undefined for a contact of another organization", async () => {
      const result = await store.find({ pKey: otherContactId });

      expect(result).toEqual({ status: "success", result: undefined });
    });

    test("resolves to undefined when nothing matches", async () => {
      const result = await store.find({ pKey: TEST_MISSING_ID });

      expect(result).toEqual({ status: "success", result: undefined });
    });
  });

  describe("update", () => {
    test("changes the last name and bumps the version", async () => {
      const result = await store.update({
        pKey: contactId,
        values: { version: 1, lastName: "Renamed" },
      });

      if (result.status === "error") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.result.lastName).toBe("Renamed");
      expect(result.result.version).toBe(2);
    });

    test("returns an error Result on a stale version", async () => {
      const result = await store.update({
        pKey: contactId,
        values: { version: 999, lastName: "Stale rename" },
      });

      expect(result.status).toBe("error");
    });

    test("errors with InvalidArrayLengthError when the id matches nothing", async () => {
      const result = await store.update({
        pKey: TEST_MISSING_ID,
        values: { version: 1, lastName: "Missing" },
      });

      if (result.status === "success") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.err).toBeInstanceOf(InvalidArrayLengthError);
    });

    test("errors with InvalidArrayLengthError for a contact of another organization", async () => {
      const result = await store.update({
        pKey: otherContactId,
        values: { version: 1, lastName: "Intruder rename" },
      });

      if (result.status === "success") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.err).toBeInstanceOf(InvalidArrayLengthError);
    });
  });

  describe("list", () => {
    test("returns only the contacts of the parent organization", async () => {
      const result = await collectionStore.list({
        pagination: { limit: 100, offset: 0 },
        sort: { field: "createdAt", direction: "asc" },
      });

      if (result.status === "error") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.result.data).toHaveLength(1);
      expect(result.result.data[0]?.id).toBe(contactId);
      expect(result.result.data[0]?.organizationId).toBe(orgId);
    });
  });

  describe("list filters", () => {
    const list = async (filters: Records["Core"]["OrganizationContacts"]["Filter"]) => {
      const result = await collectionStore.list({
        pagination: { limit: 100, offset: 0 },
        sort: { field: "lastName", direction: "asc" },
        filters,
      });

      if (result.status === "error") {
        throw result.err;
      }

      return result.result.data.map(({ lastName }) => lastName);
    };

    beforeEach(async () => {
      await db.delete(contacts);
      await db.insert(contacts).values([
        {
          organizationId: orgId,
          type: ContactType.PAYROLL,
          lastName: "Muster",
          firstName: "Hans",
          email: "hans@muster.ch",
        },
        {
          organizationId: orgId,
          type: ContactType.GENERAL,
          lastName: "Dupont",
          firstName: "Marie",
          companyName: "Acme Inc.",
          email: "marie@example.com",
        },
      ]);
    });

    test.each([
      [ContactType.PAYROLL, ["Muster"]],
      [ContactType.GENERAL, ["Dupont"]],
    ])("returns the contacts of the type %p", async (type, expected) => {
      expect(await list({ type })).toEqual(expected);
    });

    test.each([
      ["muster", ["Muster"]],
      ["MARIE", ["Dupont"]],
      ["acme", ["Dupont"]],
      ["example.com", ["Dupont"]],
      ["unknown", []],
    ])(
      "returns the contacts whose names, company or email contain the search %p",
      async (search, expected) => {
        expect(await list({ search })).toEqual(expected);
      },
    );

    test("combines the type and the search", async () => {
      expect(await list({ type: ContactType.PAYROLL, search: "marie" })).toEqual([]);
    });
  });

  describe("insert", () => {
    test("stamps the parent organization id and returns the contact parsed", async () => {
      const result = await collectionStore.insert({
        values: {
          type: ContactType.PAYROLL,
          lastName: "Meier",
          firstName: "Petra",
          companyName: "Acme Inc.",
          phone: "+41440000000",
        },
      });

      if (result.status === "error") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.result).toMatchObject({
        organizationId: orgId,
        type: ContactType.PAYROLL,
        lastName: "Meier",
        firstName: "Petra",
        companyName: "Acme Inc.",
        phone: "+41440000000",
        version: 1,
      });
    });
  });

  describe("delete", () => {
    test("deletes a contact and returns it", async () => {
      const result = await store.delete({ pKey: contactId });

      if (result.status === "error") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.result?.id).toBe(contactId);
      expect(await store.find({ pKey: contactId })).toEqual({
        status: "success",
        result: undefined,
      });
    });

    test("resolves to undefined and keeps a contact of another organization", async () => {
      const result = await store.delete({ pKey: otherContactId });

      expect(result).toEqual({ status: "success", result: undefined });

      const found = await DbOrganizationContacts.create({
        db,
        userId: TEST_OTHER_USER_ID,
      }).find({ pKey: otherContactId });

      if (found.status === "error") {
        expect(true).toBeFalse();
        return;
      }

      expect(found.result?.id).toBe(otherContactId);
    });

    test("resolves to undefined when nothing matches", async () => {
      const result = await store.delete({ pKey: TEST_MISSING_ID });

      expect(result).toEqual({ status: "success", result: undefined });
    });
  });
});
