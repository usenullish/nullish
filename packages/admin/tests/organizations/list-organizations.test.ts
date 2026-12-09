import { afterAll, beforeEach, describe, expect, test } from "bun:test";
import { eq } from "drizzle-orm";
import { DbSchema } from "@usenullish/nullish-schema/db";
import { ListOrganizationsService } from "../../src/organizations/services/list-organizations";
import { createOrganization, openTestDb, resetDb, seedUsers, TEST_USER_ID } from "../_test-utils";

const organizations = DbSchema.Core.Organizations.OrganizationsSchema;

const instance = await openTestDb();
const db = instance.connection;

const service = ListOrganizationsService.create({ db });

const markDeleted = async ({
  organizationId,
  daysAgo,
}: {
  organizationId: string;
  daysAgo: number;
}): Promise<Date> => {
  const deletedAt = new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000);

  await db.update(organizations).set({ deletedAt }).where(eq(organizations.id, organizationId));

  return deletedAt;
};

const rename = async ({
  organizationId,
  name,
}: {
  organizationId: string;
  name: string;
}): Promise<void> => {
  await db.update(organizations).set({ name }).where(eq(organizations.id, organizationId));
};

describe("ListOrganizationsService", () => {
  beforeEach(async () => {
    await resetDb(db);
    await seedUsers(db);
  });

  afterAll(async () => {
    await resetDb(db);
    await instance.close();
  });

  describe("list", () => {
    test("returns an empty list when there is no organization", async () => {
      const result = await service.list();

      expect(result).toEqual({ status: "success", result: [] });
    });

    test("lists an organization that is not deleted without a deletion date", async () => {
      const organizationId = await createOrganization(db, TEST_USER_ID);

      const result = await service.list();

      expect(result).toEqual({
        status: "success",
        result: [{ id: organizationId, name: `Org ${TEST_USER_ID}`, deletedAt: null }],
      });
    });

    test("lists an organization marked deleted with its deletion date", async () => {
      const organizationId = await createOrganization(db, TEST_USER_ID);
      const deletedAt = await markDeleted({ organizationId, daysAgo: 5 });

      const result = await service.list();

      expect(result).toEqual({
        status: "success",
        result: [{ id: organizationId, name: `Org ${TEST_USER_ID}`, deletedAt }],
      });
    });

    test("lists the organizations deleted or not, ordered by name", async () => {
      const zuluId = await createOrganization(db, TEST_USER_ID);
      await rename({ organizationId: zuluId, name: "Zulu" });
      const alphaId = await createOrganization(db, TEST_USER_ID);
      await rename({ organizationId: alphaId, name: "Alpha" });
      await markDeleted({ organizationId: alphaId, daysAgo: 40 });
      const mikeId = await createOrganization(db, TEST_USER_ID);
      await rename({ organizationId: mikeId, name: "Mike" });

      const result = await service.list();

      if (result.status === "error") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.result.map(({ id }) => id)).toEqual([alphaId, mikeId, zuluId]);
    });
  });
});
