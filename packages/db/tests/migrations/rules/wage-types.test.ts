import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { envDbUrl } from "@usenullish/nullish-env";
import { WageTypeKind } from "@usenullish/nullish-schema/db";
import {
  accountByCode,
  causeMessage,
  createOrganization,
  resetDb,
  seedUsers,
  wageTypeByCode,
  wageTypes,
} from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("wage types", () => {
  let organizationId: string;
  let salariesAccountId: string;

  const insertWageType = (values: Partial<typeof wageTypes.$inferInsert>) =>
    db
      .insert(wageTypes)
      .values({
        organizationId,
        code: "1100",
        name: "Ortszulage",
        kind: WageTypeKind.EARNING,
        accountId: salariesAccountId,
        ...values,
      })
      .returning();

  const errorOf = (values: Partial<typeof wageTypes.$inferInsert>) =>
    insertWageType(values).catch((e: unknown) => e);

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
    ({ id: salariesAccountId } = await accountByCode(db, organizationId, "5000"));
  });

  test("accepts a wage type created by the organization", async () => {
    const [row] = await insertWageType({});

    expect(row?.name).toBe("Ortszulage");
  });

  describe("wage_types_organization_code_uidx", () => {
    test("rejects a code already used in the organization", async () => {
      expect(causeMessage(await errorOf({ code: "1000" }))).toContain(
        "wage_types_organization_code_uidx",
      );
    });
  });

  describe("check_wage_types_account", () => {
    test("rejects an account of another organization", async () => {
      const otherOrganizationId = await createOrganization(db);
      const { id: otherAccountId } = await accountByCode(db, otherOrganizationId, "5000");

      expect(causeMessage(await errorOf({ accountId: otherAccountId }))).toContain(
        "does not belong to the organization of wage type",
      );
    });

    test("rejects an account with child accounts", async () => {
      const { parentId } = await accountByCode(db, organizationId, "5000");

      expect(causeMessage(await errorOf({ accountId: parentId ?? undefined }))).toContain(
        "has child accounts",
      );
    });

    test("rejects moving a seeded wage type to an account of another organization", async () => {
      const wageType = await wageTypeByCode(db, organizationId, "1000");
      const otherOrganizationId = await createOrganization(db);
      const { id: otherAccountId } = await accountByCode(db, otherOrganizationId, "5000");

      const error = await db
        .update(wageTypes)
        .set({ accountId: otherAccountId })
        .where(eq(wageTypes.id, wageType.id))
        .catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("does not belong to the organization of wage type");
    });
  });

  describe("check_organization_immutable", () => {
    test("rejects changing the organization of a wage type", async () => {
      const wageType = await wageTypeByCode(db, organizationId, "1000");
      const otherOrganizationId = await createOrganization(db);

      const error = await db
        .update(wageTypes)
        .set({ organizationId: otherOrganizationId })
        .where(eq(wageTypes.id, wageType.id))
        .catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("organization_id cannot be changed once set");
    });
  });
});
