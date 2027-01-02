import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { envDbUrl } from "@usenullish/nullish-env";
import { SystemWageTypePurpose } from "@usenullish/nullish-schema/db";
import {
  causeMessage,
  createOrganization,
  resetDb,
  seedUsers,
  systemWageTypes,
  wageTypeByCode,
} from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("system wage types", () => {
  let organizationId: string;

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
  });

  describe("system_wage_types_org_purpose_uidx", () => {
    test("rejects a second wage type for the same purpose", async () => {
      const { id: monthlySalaryId } = await wageTypeByCode(db, organizationId, "1000");

      const error = await db
        .insert(systemWageTypes)
        .values({
          organizationId,
          wageTypeId: monthlySalaryId,
          purpose: SystemWageTypePurpose.SOCIAL_SECURITY_CONTRIBUTION,
        })
        .catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("system_wage_types_org_purpose_uidx");
    });
  });

  describe("system_wage_types_org_wage_type_uidx", () => {
    test("rejects a second purpose for the same wage type", async () => {
      const { id: socialSecurityId } = await wageTypeByCode(db, organizationId, "5010");

      const error = await db
        .update(systemWageTypes)
        .set({ wageTypeId: socialSecurityId })
        .where(
          and(
            eq(systemWageTypes.organizationId, organizationId),
            eq(systemWageTypes.purpose, SystemWageTypePurpose.OCCUPATIONAL_PENSION_CONTRIBUTION),
          ),
        )
        .catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("system_wage_types_org_wage_type_uidx");
    });
  });

  describe("check_organization_immutable", () => {
    test("rejects changing organization_id once set", async () => {
      const otherOrganizationId = await createOrganization(db);

      const error = await db
        .update(systemWageTypes)
        .set({ organizationId: otherOrganizationId })
        .where(eq(systemWageTypes.organizationId, organizationId))
        .catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("organization_id cannot be changed once set");
    });
  });

  describe("check_system_wage_types_wage_type", () => {
    test("rejects moving a system wage type to a wage type of another organization", async () => {
      const otherOrganizationId = await createOrganization(db);
      const { id: otherWageTypeId } = await wageTypeByCode(db, otherOrganizationId, "5010");

      const error = await db
        .update(systemWageTypes)
        .set({ wageTypeId: otherWageTypeId })
        .where(eq(systemWageTypes.organizationId, organizationId))
        .catch((e: unknown) => e);

      expect(causeMessage(error)).toContain(
        "does not belong to the organization of system wage type",
      );
    });
  });
});
