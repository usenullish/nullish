import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { eq } from "drizzle-orm";
import { assertNonNullish } from "@usenullish/nullish-common";
import { envDbUrl } from "@usenullish/nullish-env";
import {
  CivilStatus,
  DbSchema,
  LegalSex,
  PayslipJournalEntryType,
} from "@usenullish/nullish-schema/db";
import { linkPayslipJournal } from "../../../src/payroll/_helpers/payslip-journal";
import {
  createOrganization,
  insertEmployment,
  resetDb,
  seedUsers,
  TEST_USER_ID,
  workingScheduleIdOf,
} from "../../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const periods = DbSchema.Ledger.Periods.PeriodsSchema;
const journalEntries = DbSchema.Ledger.Journal.JournalEntriesSchema;
const batches = DbSchema.Payroll.Batches.BatchesSchema;
const employees = DbSchema.Payroll.Employees.EmployeesSchema;
const positions = DbSchema.Payroll.Employments.PositionsSchema;
const payslips = DbSchema.Payroll.Payslips.PayslipsSchema;
const payslipJournalEntries = DbSchema.Payroll.PayslipJournal.PayslipJournalEntriesSchema;

const march = { startOn: new Date("2026-03-01"), endOn: new Date("2026-03-31") };

describe("payroll/_helpers/payslip-journal", () => {
  let organizationId: string;
  let payslipId: string;

  const createJournalEntry = async (): Promise<string> => {
    const [entry] = await db
      .insert(journalEntries)
      .values({ organizationId, validOn: new Date("2026-03-25"), reference: "Salary" })
      .returning();
    assertNonNullish(entry);
    return entry.id;
  };

  const link = (args: Omit<Parameters<typeof linkPayslipJournal>[0], "tx">) =>
    db.transaction((tx) => linkPayslipJournal({ tx, ...args }));

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);

    organizationId = await createOrganization(db, TEST_USER_ID);

    await db.insert(periods).values({
      organizationId,
      startOn: new Date("2026-01-01"),
      endOn: new Date("2026-12-31"),
    });
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  beforeEach(async () => {
    const [batch] = await db
      .insert(batches)
      .values({ organizationId, ...march })
      .returning();
    assertNonNullish(batch);

    const [employee] = await db
      .insert(employees)
      .values({
        organizationId,
        lastName: "Muster",
        firstName: "Anne",
        legalSex: LegalSex.FEMALE,
        bornOn: new Date("1990-01-01"),
        nationality: "CH",
        civilStatus: CivilStatus.SINGLE,
        postalCode: "3000",
        city: "Bern",
        country: "CH",
        language: "de",
      })
      .returning();
    assertNonNullish(employee);

    const employmentId = await insertEmployment({
      db,
      organizationId,
      employeeId: employee.id,
      startOn: new Date("2024-01-01"),
      workingScheduleId: await workingScheduleIdOf(db, organizationId),
    });

    const [position] = await db
      .select()
      .from(positions)
      .where(eq(positions.employmentId, employmentId));
    assertNonNullish(position);

    const [payslip] = await db
      .insert(payslips)
      .values({
        organizationId,
        batchId: batch.id,
        employmentId,
        positionId: position.id,
        ...march,
        currency: "CHF",
      })
      .returning();
    assertNonNullish(payslip);

    payslipId = payslip.id;
  });

  describe("linkPayslipJournal", () => {
    test("links the journal entry to the payslip", async () => {
      const journalEntryId = await createJournalEntry();

      await link({
        organizationId,
        payslipId,
        journalEntryId,
        entryType: PayslipJournalEntryType.PAYMENT,
      });

      const rows = await db
        .select({
          organizationId: payslipJournalEntries.organizationId,
          payslipId: payslipJournalEntries.payslipId,
          journalEntryId: payslipJournalEntries.journalEntryId,
          type: payslipJournalEntries.type,
        })
        .from(payslipJournalEntries)
        .where(eq(payslipJournalEntries.payslipId, payslipId));

      expect(rows).toEqual([
        { organizationId, payslipId, journalEntryId, type: PayslipJournalEntryType.PAYMENT },
      ]);
    });

    test("throws for a second payment of the payslip", async () => {
      await link({
        organizationId,
        payslipId,
        journalEntryId: await createJournalEntry(),
        entryType: PayslipJournalEntryType.PAYMENT,
      });

      const journalEntryId = await createJournalEntry();

      await expect(
        link({
          organizationId,
          payslipId,
          journalEntryId,
          entryType: PayslipJournalEntryType.PAYMENT,
        }),
      ).rejects.toThrow();
    });
  });
});
