import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { drizzle } from "drizzle-orm/bun-sql";
import { envDbUrl } from "@usenullish/nullish-env";
import { PayslipJournalEntryType } from "@usenullish/nullish-schema/db";
import {
  causeMessage,
  createEmployee,
  createEmployment,
  createPayslip,
  createJournalEntry,
  createOrganization,
  createPeriod,
  payslipJournalEntries,
  resetDb,
  seedUsers,
} from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("check_payslip_journal_entries_organization", () => {
  let organizationId: string;
  let otherOrganizationId: string;
  let payslipId: string;
  let journalEntryId: string;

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
    await createPeriod(db, organizationId, { startOn: new Date("2026-01-01") });
    payslipId = await createPayslip(
      db,
      organizationId,
      await createEmployment(db, organizationId, await createEmployee(db, organizationId)),
    );

    otherOrganizationId = await createOrganization(db);
    await createPeriod(db, otherOrganizationId, { startOn: new Date("2026-01-01") });
    journalEntryId = await createJournalEntry(db, otherOrganizationId, new Date("2026-01-15"));
  });

  test("rejects a link with another organization than its payslip", async () => {
    const error = await db
      .insert(payslipJournalEntries)
      .values({
        organizationId: otherOrganizationId,
        payslipId,
        journalEntryId,
        type: PayslipJournalEntryType.ISSUE,
      })
      .catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("organization_id must match the parent payroll.payslips");
  });
});
