import { StatutoryContribution } from "@usenullish/nullish-schema/db";
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { envDbUrl } from "@usenullish/nullish-env";
import { DbStatutoryContributionRates } from "../../../src/payroll/records/statutory-contribution-rates";
import { resetDb, seedUsers, TEST_OTHER_USER_ID } from "../../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("payroll/records/statutory-contribution-rates", () => {
  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  describe("list", () => {
    test("returns the seeded rates to any user", async () => {
      const result = await DbStatutoryContributionRates.create({
        db,
        userId: TEST_OTHER_USER_ID,
      }).list({
        pagination: { limit: 100, offset: 0 },
        sort: { field: "startOn", direction: "asc" },
      });

      if (result.status === "error") {
        throw result.err;
      }

      const contributions = new Set(result.result.data.map(({ contribution }) => contribution));

      expect([...contributions].sort()).toEqual(Object.values(StatutoryContribution).sort());
    });
  });
});
