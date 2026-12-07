import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { drizzle } from "drizzle-orm/bun-sql";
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
  resetDb,
  seedUsers,
} from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("check_payslip_journal_entries_journal_entry", () => {
  let organizationId: string;
  let payslipId: string;

  const createEntry = async (organizationId: string): Promise<string> => {
    await createPeriod(db, organizationId, { startOn: new Date("2026-01-01") });
    return await createJournalEntry(db, organizationId, new Date("2026-01-15"));
  };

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
    payslipId = await createPayslip(
      db,
      organizationId,
      await createEmployment(db, organizationId, await createEmployee(db, organizationId)),
    );
  });

  test("accepts a journal entry of the organization", async () => {
    const journalEntryId = await createEntry(organizationId);

    expect(await createPayslipJournalEntry(db, payslipId, journalEntryId)).toBeDefined();
  });

  test("rejects a journal entry of another organization", async () => {
    const journalEntryId = await createEntry(await createOrganization(db));

    const error = await createPayslipJournalEntry(db, payslipId, journalEntryId).catch(
      (e: unknown) => e,
    );

    expect(causeMessage(error)).toContain("does not belong to the organization of payslip");
  });
});
