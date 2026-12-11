import { afterAll, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { eq, lt } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { envDbUrl } from "@usenullish/nullish-env";
import { causeMessage, statutorySettings } from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("statutory settings", () => {
  const insertSettings = (values: Partial<typeof statutorySettings.$inferInsert>) =>
    db
      .insert(statutorySettings)
      .values({
        startOn: new Date("2020-01-01"),
        endOn: new Date("2020-12-31"),
        retirementAge: 65,
        contributionStartAge: 17,
        ...values,
      })
      .returning();

  const errorOf = (values: Partial<typeof statutorySettings.$inferInsert>) =>
    insertSettings(values).catch((e: unknown) => e);

  afterAll(async () => {
    await db.delete(statutorySettings).where(lt(statutorySettings.startOn, new Date("2024-01-01")));
    await client.close();
  });

  describe("seed", () => {
    test("seeds a retirement age of 65 and a contribution start age of 17 since 2024", async () => {
      const rows = await db
        .select()
        .from(statutorySettings)
        .where(eq(statutorySettings.startOn, new Date("2024-01-01")));

      expect(rows).toMatchObject([
        {
          startOn: new Date("2024-01-01"),
          endOn: null,
          retirementAge: 65,
          contributionStartAge: 17,
        },
      ]);
    });
  });

  describe("statutory_settings_no_overlap", () => {
    test("rejects settings starting while the seeded ones apply", async () => {
      expect(
        causeMessage(await errorOf({ startOn: new Date("2030-01-01"), endOn: null })),
      ).toContain("statutory_settings_no_overlap");
    });

    test("accepts past settings ending before the seeded ones start", async () => {
      const [row] = await insertSettings({});

      expect(row?.retirementAge).toBe(65);
    });
  });

  describe("checks", () => {
    test("rejects settings ending before they start", async () => {
      expect(
        causeMessage(
          await errorOf({ startOn: new Date("2019-01-01"), endOn: new Date("2018-12-31") }),
        ),
      ).toContain("statutory_settings_end_after_start");
    });

    test("rejects a retirement age of zero", async () => {
      expect(
        causeMessage(
          await errorOf({
            startOn: new Date("2018-01-01"),
            endOn: new Date("2018-12-31"),
            retirementAge: 0,
            contributionStartAge: null,
          }),
        ),
      ).toContain("statutory_settings_retirement_age_positive");
    });

    test("rejects a negative contribution start age", async () => {
      expect(
        causeMessage(
          await errorOf({
            startOn: new Date("2017-01-01"),
            endOn: new Date("2017-12-31"),
            contributionStartAge: -1,
          }),
        ),
      ).toContain("statutory_settings_contribution_start_age_below_retirement");
    });

    test("rejects a contribution start age at the retirement age", async () => {
      expect(
        causeMessage(
          await errorOf({
            startOn: new Date("2016-01-01"),
            endOn: new Date("2016-12-31"),
            contributionStartAge: 65,
          }),
        ),
      ).toContain("statutory_settings_contribution_start_age_below_retirement");
    });
  });
});
