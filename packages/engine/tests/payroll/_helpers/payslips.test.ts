import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { asc, desc, eq } from "drizzle-orm";
import { assertNonNullish } from "@usenullish/nullish-common";
import { envDbUrl } from "@usenullish/nullish-env";
import { CivilStatus, DbSchema, LegalSex, PayslipStatus } from "@usenullish/nullish-schema/db";
import { findPayslip, listPayslips } from "../../../src/payroll/_helpers/payslips";
import {
  createOrganization,
  insertEmployment,
  resetDb,
  seedUsers,
  TEST_MISSING_ID,
  TEST_USER_ID,
  workingScheduleIdOf,
} from "../../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const batches = DbSchema.Payroll.Batches.BatchesSchema;
const employees = DbSchema.Payroll.Employees.EmployeesSchema;
const positions = DbSchema.Payroll.Employments.PositionsSchema;
const payslips = DbSchema.Payroll.Payslips.PayslipsSchema;

const march = { startOn: new Date("2026-03-01"), endOn: new Date("2026-03-31") };
const april = { startOn: new Date("2026-04-01"), endOn: new Date("2026-04-30") };

const insertBatch = async ({
  organizationId,
  startOn = march.startOn,
  endOn = march.endOn,
}: {
  organizationId: string;
  startOn?: Date;
  endOn?: Date;
}): Promise<string> => {
  const [row] = await db.insert(batches).values({ organizationId, startOn, endOn }).returning();
  assertNonNullish(row);
  return row.id;
};

const createPayslip = async ({
  organizationId,
  batchId,
  lastName,
  startOn = march.startOn,
  endOn = march.endOn,
}: {
  organizationId: string;
  batchId: string;
  lastName: string;
  startOn?: Date;
  endOn?: Date;
}): Promise<string> => {
  const [employee] = await db
    .insert(employees)
    .values({
      organizationId,
      lastName,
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
      batchId,
      employmentId,
      positionId: position.id,
      startOn,
      endOn,
      currency: "CHF",
    })
    .returning();
  assertNonNullish(payslip);
  return payslip.id;
};

describe("payroll/_helpers/payslips", () => {
  const pagination = { limit: 100, offset: 0 };
  const byCreation = [asc(payslips.createdAt), asc(payslips.id)];

  const list = (args: Omit<Parameters<typeof listPayslips>[0], "tx">) =>
    db.transaction((tx) => listPayslips({ tx, ...args }));

  const find = (args: Omit<Parameters<typeof findPayslip>[0], "tx">) =>
    db.transaction((tx) => findPayslip({ tx, ...args }));

  let batchId: string;
  let emptyBatchId: string;
  let musterId: string;
  let kellerId: string;

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);

    const organizationId = await createOrganization(db, TEST_USER_ID);

    batchId = await insertBatch({ organizationId });
    emptyBatchId = await insertBatch({ organizationId });
    const aprilBatchId = await insertBatch({ organizationId, ...april });

    musterId = await createPayslip({ organizationId, batchId, lastName: "Muster" });
    kellerId = await createPayslip({ organizationId, batchId, lastName: "Keller" });
    await db
      .update(payslips)
      .set({ status: PayslipStatus.ISSUED })
      .where(eq(payslips.id, kellerId));

    await createPayslip({ organizationId, batchId: aprilBatchId, lastName: "Other", ...april });
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  describe("findPayslip", () => {
    test("returns the payslip", async () => {
      expect(await find({ id: musterId })).toMatchObject({
        id: musterId,
        batchId,
        status: PayslipStatus.DRAFT,
        currency: "CHF",
        ...march,
      });
    });

    test("resolves to undefined when nothing matches", async () => {
      expect(await find({ id: TEST_MISSING_ID })).toBeUndefined();
    });
  });

  describe("listPayslips", () => {
    test("returns the payslips of the batch", async () => {
      const data = await list({ batchId, orderBy: byCreation, pagination });

      expect(data.map(({ id }) => id)).toEqual([musterId, kellerId]);
    });

    test("returns the payslips in the given order", async () => {
      const data = await list({
        batchId,
        orderBy: [desc(payslips.createdAt), desc(payslips.id)],
        pagination,
      });

      expect(data.map(({ id }) => id)).toEqual([kellerId, musterId]);
    });

    test("pages the payslips", async () => {
      const data = await list({
        batchId,
        orderBy: byCreation,
        pagination: { limit: 1, offset: 1 },
      });

      expect(data.map(({ id }) => id)).toEqual([kellerId]);
    });

    test("returns nothing for a batch without payslips", async () => {
      expect(await list({ batchId: emptyBatchId, orderBy: byCreation, pagination })).toEqual([]);
    });

    test("returns nothing for a missing batch", async () => {
      expect(await list({ batchId: TEST_MISSING_ID, orderBy: byCreation, pagination })).toEqual([]);
    });
  });
});
