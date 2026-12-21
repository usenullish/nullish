import { afterAll, beforeAll, describe, expect, test } from "bun:test";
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
import { DbCollectionPayslipJournal } from "../../../src/payroll/records/payslip-journal";
import { EngineError } from "../../../src/errors";
import {
  createOrganization,
  insertEmployment,
  resetDb,
  seedUsers,
  TEST_OTHER_USER_ID,
  TEST_USER_ID,
  workingScheduleIdOf,
} from "../../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const LIST_QUERY = {
  pagination: { limit: 100, offset: 0 },
  sort: { field: "createdAt" as const, direction: "asc" as const },
};

const periods = DbSchema.Ledger.Periods.PeriodsSchema;
const journalEntries = DbSchema.Ledger.Journal.JournalEntriesSchema;
const batches = DbSchema.Payroll.Batches.BatchesSchema;
const employees = DbSchema.Payroll.Employees.EmployeesSchema;
const positions = DbSchema.Payroll.Employments.PositionsSchema;
const payslips = DbSchema.Payroll.Payslips.PayslipsSchema;
const payslipJournalEntries = DbSchema.Payroll.PayslipJournal.PayslipJournalEntriesSchema;

const march = { startOn: new Date("2026-03-01"), endOn: new Date("2026-03-31") };

const createPayslip = async (organizationId: string): Promise<string> => {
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
  return payslip.id;
};

const seedJournalEntry = async (organizationId: string): Promise<string> => {
  await db.insert(periods).values({
    organizationId,
    startOn: new Date("2026-01-01"),
    endOn: new Date("2026-12-31"),
  });

  const [entry] = await db
    .insert(journalEntries)
    .values({ organizationId, validOn: new Date("2026-03-25"), reference: "TEST" })
    .returning();
  assertNonNullish(entry);
  return entry.id;
};

const seedLink = async (organizationId: string): Promise<string> => {
  const [row] = await db
    .insert(payslipJournalEntries)
    .values({
      organizationId,
      payslipId: await createPayslip(organizationId),
      journalEntryId: await seedJournalEntry(organizationId),
      type: PayslipJournalEntryType.PAYMENT,
    })
    .returning();
  assertNonNullish(row);
  return row.id;
};

describe("payroll/records/payslip-journal", () => {
  let orgId: string;
  let otherOrgId: string;
  let linkId: string;

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);

    orgId = await createOrganization(db, TEST_USER_ID);
    otherOrgId = await createOrganization(db, TEST_OTHER_USER_ID);

    linkId = await seedLink(orgId);
    await seedLink(otherOrgId);
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  const store = (foreignKeyId: string) =>
    DbCollectionPayslipJournal.create({ db, userId: TEST_USER_ID, foreignKeyId });

  describe("list", () => {
    test("returns only the payslip journal entries of the organization", async () => {
      const result = await store(orgId).list(LIST_QUERY);

      if (result.status === "error") {
        throw result.err;
      }

      expect(result.result.data.map(({ id }) => id)).toEqual([linkId]);
    });

    test("returns nothing of an organization the user is not a member of", async () => {
      const result = await store(otherOrgId).list(LIST_QUERY);

      expect(result).toEqual({ status: "success", result: { data: [] } });
    });
  });

  describe("insert", () => {
    test("is not supported", async () => {
      const result = await store(orgId).insert({
        values: {
          organizationId: orgId,
          payslipId: crypto.randomUUID(),
          journalEntryId: crypto.randomUUID(),
          type: PayslipJournalEntryType.PAYMENT,
        },
      });

      if (result.status === "success") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.err).toBeInstanceOf(EngineError);
    });
  });
});
