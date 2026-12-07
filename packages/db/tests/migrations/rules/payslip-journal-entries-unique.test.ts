import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { envDbUrl } from "@usenullish/nullish-env";
import { PayslipJournalEntryType } from "@usenullish/nullish-schema/db";
import {
  causeMessage,
  createEmployee,
  createEmployment,
  createJournalEntry,
  createOrganization,
  createPayslip,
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

  const createEmployeePayslip = async (): Promise<string> =>
    await createPayslip(
      db,
      organizationId,
      await createEmployment(db, organizationId, await createEmployee(db, organizationId)),
    );

  test("accepts one journal entry booking several payslips", async () => {
    await createPayslipJournalEntry(db, await createEmployeePayslip(), journalEntryId);
    await createPayslipJournalEntry(db, await createEmployeePayslip(), journalEntryId);

    const rows = await db
      .select()
      .from(payslipJournalEntries)
      .where(eq(payslipJournalEntries.journalEntryId, journalEntryId));

    expect(rows).toHaveLength(2);
  });

  test("accepts an issue and a payment of the same payslip", async () => {
    const payslipId = await createEmployeePayslip();
    const paymentEntryId = await createJournalEntry(db, organizationId, new Date("2026-02-01"));

    await createPayslipJournalEntry(db, payslipId, journalEntryId, PayslipJournalEntryType.ISSUE);
    await createPayslipJournalEntry(db, payslipId, paymentEntryId, PayslipJournalEntryType.PAYMENT);

    const rows = await db
      .select()
      .from(payslipJournalEntries)
      .where(eq(payslipJournalEntries.payslipId, payslipId));

    expect(rows).toHaveLength(2);
  });

  test("rejects a second issue of the same payslip", async () => {
    const payslipId = await createEmployeePayslip();
    const otherEntryId = await createJournalEntry(db, organizationId, new Date("2026-01-31"));

    await createPayslipJournalEntry(db, payslipId, journalEntryId);

    const error = await createPayslipJournalEntry(db, payslipId, otherEntryId).catch(
      (e: unknown) => e,
    );

    expect(causeMessage(error)).toContain("payslip_journal_entries_payslip_type_uidx");
  });

  test("rejects a second payment of the same payslip", async () => {
    const payslipId = await createEmployeePayslip();
    const otherEntryId = await createJournalEntry(db, organizationId, new Date("2026-02-01"));

    await createPayslipJournalEntry(db, payslipId, journalEntryId, PayslipJournalEntryType.PAYMENT);

    const error = await createPayslipJournalEntry(
      db,
      payslipId,
      otherEntryId,
      PayslipJournalEntryType.PAYMENT,
    ).catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("payslip_journal_entries_payslip_type_uidx");
  });
});
