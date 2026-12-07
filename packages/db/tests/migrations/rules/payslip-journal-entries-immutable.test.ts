import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { PayslipJournalEntryType } from "@usenullish/nullish-schema/db";
import { envDbUrl } from "@usenullish/nullish-env";
import {
  causeMessage,
  createEmployee,
  createEmployment,
  createPayslip,
  createPayslipJournalEntry,
  createJournalEntry,
  createOrganization,
  createPeriod,
  payslipJournalEntries,
  resetDb,
  seedUsers,
} from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("check_payslip_journal_entries_immutable", () => {
  let organizationId: string;

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);
  });

  afterAll(async () => {
    await client.close();
  });

  beforeEach(async () => {
    organizationId = await createOrganization(db);
    await createPeriod(db, organizationId, { startOn: new Date("2026-01-01") });
  });

  test("rejects any update, even a no-op one", async () => {
    const payslipId = await createPayslip(
      db,
      organizationId,
      await createEmployment(db, organizationId, await createEmployee(db, organizationId)),
    );
    const journalEntryId = await createJournalEntry(db, organizationId, new Date("2026-01-15"));
    const rowId = await createPayslipJournalEntry(db, payslipId, journalEntryId);

    const error = await db
      .update(payslipJournalEntries)
      .set({ type: PayslipJournalEntryType.ISSUE })
      .where(eq(payslipJournalEntries.id, rowId))
      .catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("cannot be modified once created");
  });
});
