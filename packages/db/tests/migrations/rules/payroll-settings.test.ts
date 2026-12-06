import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { envDbUrl } from "@usenullish/nullish-env";
import { Rounding } from "@usenullish/nullish-schema/db";
import {
  causeMessage,
  createOrganization,
  payrollSettings,
  payrollSettingsRow,
  resetDb,
  seedUsers,
} from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("payroll settings", () => {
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

  describe("seed_payroll_settings_for_organization", () => {
    test("creates a payroll_settings row rounding to five units", async () => {
      const settings = await payrollSettingsRow(db, organizationId);

      expect(settings.rounding).toBe(Rounding.FIVE_UNITS);
    });
  });

  describe("rounding", () => {
    test("accepts rounding to the unit", async () => {
      const settings = await payrollSettingsRow(db, organizationId);

      const [updated] = await db
        .update(payrollSettings)
        .set({ rounding: Rounding.UNIT })
        .where(eq(payrollSettings.id, settings.id))
        .returning();

      expect(updated?.rounding).toBe(Rounding.UNIT);
    });
  });

  describe("payroll_settings_org_uidx", () => {
    test("rejects a second payroll_settings row for the organization", async () => {
      const error = await db
        .insert(payrollSettings)
        .values({ organizationId })
        .catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("payroll_settings_org_uidx");
    });
  });

  describe("check_organization_immutable", () => {
    test("rejects moving the settings to another organization", async () => {
      const settings = await payrollSettingsRow(db, organizationId);
      const otherOrganizationId = await createOrganization(db);

      const error = await db
        .update(payrollSettings)
        .set({ organizationId: otherOrganizationId })
        .where(eq(payrollSettings.id, settings.id))
        .catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("organization_id cannot be changed once set");
    });
  });
});
