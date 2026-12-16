import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { envDbUrl } from "@usenullish/nullish-env";
import {
  causeMessage,
  createJournalEntry,
  createOrganization,
  createEmployeePayslip,
  createPayslipJournalEntry,
  createPeriod,
  payslipJournalEntries,
  resetDb,
  seedUsers,
} from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("payslip_journal_entries_payslip_type_uidx", () => {
  let organizationId: string;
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
    journalEntryId = await createJournalEntry(db, organizationId, new Date("2026-01-31"));
  });

  test("accepts a payment for each payslip", async () => {
    const payslipId = await createEmployeePayslip(db, organizationId);
    const otherPayslipId = await createEmployeePayslip(db, organizationId);
    const otherEntryId = await createJournalEntry(db, organizationId, new Date("2026-01-31"));

    await createPayslipJournalEntry(db, payslipId, journalEntryId);
    await createPayslipJournalEntry(db, otherPayslipId, otherEntryId);

    const rows = await db
      .select()
      .from(payslipJournalEntries)
      .where(eq(payslipJournalEntries.payslipId, otherPayslipId));

    expect(rows).toHaveLength(1);
  });

  test("rejects a second payment of the same payslip", async () => {
    const payslipId = await createEmployeePayslip(db, organizationId);
    const otherEntryId = await createJournalEntry(db, organizationId, new Date("2026-01-31"));

    await createPayslipJournalEntry(db, payslipId, journalEntryId);

    const error = await createPayslipJournalEntry(db, payslipId, otherEntryId).catch(
      (e: unknown) => e,
    );

    expect(causeMessage(error)).toContain("payslip_journal_entries_payslip_type_uidx");
  });
});
