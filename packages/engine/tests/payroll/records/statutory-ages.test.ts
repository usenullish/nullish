import { LegalSex } from "@usenullish/nullish-schema/db";
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { envDbUrl } from "@usenullish/nullish-env";
import { DbStatutoryAges } from "../../../src/payroll/records/statutory-ages";
import { resetDb, seedUsers, TEST_OTHER_USER_ID } from "../../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("payroll/records/statutory-ages", () => {
  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  describe("list", () => {
    test("returns the seeded ages to any user", async () => {
      const result = await DbStatutoryAges.create({ db, userId: TEST_OTHER_USER_ID }).list({
        pagination: { limit: 100, offset: 0 },
        sort: { field: "startOn", direction: "asc" },
      });

      if (result.status === "error") {
        throw result.err;
      }

      expect(result.result.data).toHaveLength(6);
      expect(result.result.data).toContainEqual(
        expect.objectContaining({
          legalSex: LegalSex.FEMALE,
          startOn: new Date("2026-01-01"),
          endOn: new Date("2026-12-31"),
          contributionStartAgeMonths: 204,
          retirementAgeMonths: 774,
        }),
      );
    });
  });
});
