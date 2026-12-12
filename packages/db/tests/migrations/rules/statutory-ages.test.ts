import { afterAll, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { asc, lt } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { envDbUrl } from "@usenullish/nullish-env";
import { LegalSex } from "@usenullish/nullish-schema/db";
import { causeMessage, statutoryAges } from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("statutory ages", () => {
  const insertAges = (values: Partial<typeof statutoryAges.$inferInsert>) =>
    db
      .insert(statutoryAges)
      .values({
        legalSex: LegalSex.FEMALE,
        startOn: new Date("1940-01-01"),
        endOn: new Date("1940-12-31"),
        contributionStartAgeMonths: 204,
        retirementAgeMonths: 756,
        ...values,
      })
      .returning();

  const errorOf = (values: Partial<typeof statutoryAges.$inferInsert>) =>
    insertAges(values).catch((e: unknown) => e);

  afterAll(async () => {
    await db.delete(statutoryAges).where(lt(statutoryAges.startOn, new Date("1948-01-01")));
    await client.close();
  });

  describe("seed", () => {
    test("seeds the contribution start age and the reference ages of AHV 21", async () => {
      const rows = await db
        .select({
          legalSex: statutoryAges.legalSex,
          startOn: statutoryAges.startOn,
          endOn: statutoryAges.endOn,
          contributionStartAgeMonths: statutoryAges.contributionStartAgeMonths,
          retirementAgeMonths: statutoryAges.retirementAgeMonths,
        })
        .from(statutoryAges)
        .orderBy(asc(statutoryAges.legalSex), asc(statutoryAges.startOn));

      expect(rows).toEqual([
        {
          legalSex: LegalSex.FEMALE,
          startOn: new Date("1948-01-01"),
          endOn: new Date("2024-12-31"),
          contributionStartAgeMonths: 204,
          retirementAgeMonths: 768,
        },
        {
          legalSex: LegalSex.FEMALE,
          startOn: new Date("2025-01-01"),
          endOn: new Date("2025-12-31"),
          contributionStartAgeMonths: 204,
          retirementAgeMonths: 771,
        },
        {
          legalSex: LegalSex.FEMALE,
          startOn: new Date("2026-01-01"),
          endOn: new Date("2026-12-31"),
          contributionStartAgeMonths: 204,
          retirementAgeMonths: 774,
        },
        {
          legalSex: LegalSex.FEMALE,
          startOn: new Date("2027-01-01"),
          endOn: new Date("2027-12-31"),
          contributionStartAgeMonths: 204,
          retirementAgeMonths: 777,
        },
        {
          legalSex: LegalSex.FEMALE,
          startOn: new Date("2028-01-01"),
          endOn: null,
          contributionStartAgeMonths: 204,
          retirementAgeMonths: 780,
        },
        {
          legalSex: LegalSex.MALE,
          startOn: new Date("1948-01-01"),
          endOn: null,
          contributionStartAgeMonths: 204,
          retirementAgeMonths: 780,
        },
      ]);
    });
  });

  describe("statutory_ages_no_overlap", () => {
    test("rejects ages starting while the seeded ones of the same sex apply", async () => {
      expect(
        causeMessage(await errorOf({ startOn: new Date("2030-01-01"), endOn: null })),
      ).toContain("statutory_ages_no_overlap");
    });

    test("accepts past ages of both sexes at the same time", async () => {
      await insertAges({});

      const [row] = await insertAges({ legalSex: LegalSex.MALE, retirementAgeMonths: 780 });

      expect(row).toMatchObject({ legalSex: LegalSex.MALE, retirementAgeMonths: 780 });
    });
  });

  describe("checks", () => {
    test("rejects ages ending before they start", async () => {
      expect(
        causeMessage(
          await errorOf({ startOn: new Date("1939-01-01"), endOn: new Date("1938-12-31") }),
        ),
      ).toContain("statutory_ages_end_after_start");
    });

    test("rejects a negative contribution start age", async () => {
      expect(
        causeMessage(
          await errorOf({
            startOn: new Date("1938-01-01"),
            endOn: new Date("1938-12-31"),
            contributionStartAgeMonths: -1,
          }),
        ),
      ).toContain("statutory_ages_contribution_start_below_retirement");
    });

    test("rejects a contribution start age at the retirement age", async () => {
      expect(
        causeMessage(
          await errorOf({
            startOn: new Date("1937-01-01"),
            endOn: new Date("1937-12-31"),
            contributionStartAgeMonths: 756,
          }),
        ),
      ).toContain("statutory_ages_contribution_start_below_retirement");
    });

    test("accepts contributions owed from birth", async () => {
      const [row] = await insertAges({
        startOn: new Date("1936-01-01"),
        endOn: new Date("1936-12-31"),
        contributionStartAgeMonths: 0,
      });

      expect(row?.contributionStartAgeMonths).toBe(0);
    });
  });
});
