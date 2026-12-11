import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { envDbUrl } from "@usenullish/nullish-env";
import { DbStatutorySettings } from "../../../src/payroll/records/statutory-settings";
import { resetDb, seedUsers, TEST_OTHER_USER_ID } from "../../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("payroll/records/statutory-settings", () => {
  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  describe("list", () => {
    test("returns the seeded settings to any user", async () => {
      const result = await DbStatutorySettings.create({ db, userId: TEST_OTHER_USER_ID }).list({
        pagination: { limit: 100, offset: 0 },
        sort: { field: "startOn", direction: "asc" },
      });

      if (result.status === "error") {
        throw result.err;
      }

      expect(result.result.data).toMatchObject([
        {
          startOn: new Date("2024-01-01"),
          endOn: null,
          retirementAge: 65,
          contributionStartAge: 17,
        },
      ]);
    });
  });
});
