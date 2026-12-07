import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { envDbUrl } from "@usenullish/nullish-env";
import { OrganizationContribution } from "@usenullish/nullish-schema/db";
import {
  causeMessage,
  createEmployee,
  createEmployment,
  createOrganization,
  employmentContributions,
  employments,
  resetDb,
  seedUsers,
} from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("employment contributions", () => {
  let organizationId: string;
  let employmentId: string;

  const insertContribution = (values: Partial<typeof employmentContributions.$inferInsert>) =>
    db
      .insert(employmentContributions)
      .values({
        organizationId,
        employmentId,
        contribution: OrganizationContribution.SICKNESS_INSURANCE,
        code: "A1",
        ...values,
      })
      .returning();

  const errorOf = (values: Partial<typeof employmentContributions.$inferInsert>) =>
    insertContribution(values).catch((e: unknown) => e);

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  beforeEach(async () => {
    organizationId = await createOrganization(db);
    const employeeId = await createEmployee(db, organizationId);
    employmentId = await createEmployment(db, organizationId, employeeId);
  });

  describe("employment_contributions_unique", () => {
    test("rejects the same code twice", async () => {
      await insertContribution({});

      expect(causeMessage(await errorOf({}))).toContain("employment_contributions_unique");
    });

    test("rejects the same contribution without code twice", async () => {
      await insertContribution({
        contribution: OrganizationContribution.FAMILY_ALLOWANCE,
        code: null,
      });

      expect(
        causeMessage(
          await errorOf({ contribution: OrganizationContribution.FAMILY_ALLOWANCE, code: null }),
        ),
      ).toContain("employment_contributions_unique");
    });

    test("accepts a contribution without code", async () => {
      const [row] = await insertContribution({
        contribution: OrganizationContribution.FAMILY_ALLOWANCE,
        code: null,
      });

      expect(row?.code).toBeNull();
    });

    test("accepts two codes of the sickness insurance", async () => {
      await insertContribution({});

      const [row] = await insertContribution({ code: "A2" });

      expect(row?.code).toBe("A2");
    });
  });

  describe("check_employment_contributions_organization", () => {
    test("rejects a contribution with another organization than its employment", async () => {
      const otherOrganizationId = await createOrganization(db);

      expect(causeMessage(await errorOf({ organizationId: otherOrganizationId }))).toContain(
        "organization_id must match the parent payroll.employments",
      );
    });
  });

  test("deletes the contributions with their employment", async () => {
    await insertContribution({});

    await db.delete(employments).where(eq(employments.id, employmentId));

    const rows = await db
      .select()
      .from(employmentContributions)
      .where(eq(employmentContributions.employmentId, employmentId));

    expect(rows).toEqual([]);
  });
});
