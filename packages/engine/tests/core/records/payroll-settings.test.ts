import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { envDbUrl } from "@usenullish/nullish-env";
import { Rounding } from "@usenullish/nullish-schema/db";
import { DbCollectionPayrollSettings } from "../../../src/core/records/payroll-settings";
import { EngineError } from "../../../src/errors";
import {
  createOrganization,
  resetDb,
  seedUsers,
  TEST_OTHER_USER_ID,
  TEST_USER_ID,
} from "../../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("core/records/payroll-settings", () => {
  let orgId: string;
  let otherOrgId: string;

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);

    orgId = await createOrganization(db, TEST_USER_ID);
    otherOrgId = await createOrganization(db, TEST_OTHER_USER_ID);
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  const list = (foreignKeyId: string) =>
    DbCollectionPayrollSettings.create({ db, userId: TEST_USER_ID, foreignKeyId }).list({
      pagination: { limit: 100, offset: 0 },
      sort: { field: "createdAt", direction: "asc" },
    });

  describe("list", () => {
    test("returns the settings of the organization", async () => {
      const result = await list(orgId);

      if (result.status === "error") {
        throw result.err;
      }

      expect(result.result.data).toEqual([
        expect.objectContaining({ organizationId: orgId, rounding: Rounding.FIVE_UNITS }),
      ]);
    });

    test("returns nothing of an organization the user is not a member of", async () => {
      const result = await list(otherOrgId);

      expect(result).toEqual({ status: "success", result: { data: [] } });
    });
  });

  describe("insert", () => {
    test("is not supported", async () => {
      const result = await DbCollectionPayrollSettings.create({
        db,
        userId: TEST_USER_ID,
        foreignKeyId: orgId,
      }).insert({ values: { rounding: Rounding.UNIT } });

      if (result.status === "success") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.err).toBeInstanceOf(EngineError);
    });
  });
});
