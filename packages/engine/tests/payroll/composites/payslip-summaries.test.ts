import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { eq } from "drizzle-orm";
import * as z from "zod";
import { assertNonNullish } from "@usenullish/nullish-common";
import { envDbUrl } from "@usenullish/nullish-env";
import { CivilStatus, DbSchema, LegalSex } from "@usenullish/nullish-schema/db";
import {
  DbCollectionPayslipSummaries,
  DbPayslipSummaries,
} from "../../../src/payroll/composites/payslip-summaries";
import {
  createOrganization,
  insertEmployment,
  resetDb,
  seedUsers,
  TEST_MISSING_ID,
  TEST_OTHER_USER_ID,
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

describe("payroll/composites/payslip-summaries", () => {
  let batchId: string;
  let emptyBatchId: string;
  let musterId: string;
  let kellerId: string;

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);

    const orgId = await createOrganization(db, TEST_USER_ID);

    batchId = await insertBatch({ organizationId: orgId });
    emptyBatchId = await insertBatch({ organizationId: orgId });
    const aprilBatchId = await insertBatch({ organizationId: orgId, ...april });

    musterId = await createPayslip({ organizationId: orgId, batchId, lastName: "Muster" });
    kellerId = await createPayslip({ organizationId: orgId, batchId, lastName: "Keller" });
    await createPayslip({
      organizationId: orgId,
      batchId: aprilBatchId,
      lastName: "Other",
      ...april,
    });
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  const list = async ({
    userId = TEST_USER_ID,
    foreignKeyId = batchId,
    limit = 100,
    offset = 0,
  }: {
    userId?: string;
    foreignKeyId?: string;
    limit?: number;
    offset?: number;
  } = {}) => {
    const result = await DbCollectionPayslipSummaries.create({
      db,
      userId,
      foreignKeyId,
    }).list({
      pagination: { limit, offset },
      sort: { field: "createdAt", direction: "asc" },
    });

    if (result.status === "error") {
      throw result.err;
    }

    return result.result.data;
  };

  describe("find", () => {
    const find = ({ userId = TEST_USER_ID, id }: { userId?: string; id: string }) =>
      DbPayslipSummaries.create({ db, userId }).find({ pKey: id });

    test("returns the payslip with its employee and its aggregates", async () => {
      const result = await find({ id: musterId });

      if (result.status === "error") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.result?.payslip.id).toBe(musterId);
      expect(result.result?.employee.lastName).toBe("Muster");
      expect(result.result?.aggregates).toEqual({ grossAmount: 0n, toPayAmount: 0n });
    });

    test("resolves to undefined for a user outside the organization", async () => {
      expect(await find({ userId: TEST_OTHER_USER_ID, id: musterId })).toEqual({
        status: "success",
        result: undefined,
      });
    });

    test("resolves to undefined when nothing matches", async () => {
      expect(await find({ id: TEST_MISSING_ID })).toEqual({
        status: "success",
        result: undefined,
      });
    });
  });

  describe("list", () => {
    test("returns the payslips of the batch with their employee", async () => {
      const data = await list();

      expect(data.map(({ payslip: { id } }) => id)).toEqual([musterId, kellerId]);
      expect(data.map(({ employee: { lastName } }) => lastName)).toEqual(["Muster", "Keller"]);
    });

    test("paginates the payslips", async () => {
      const data = await list({ limit: 1, offset: 1 });

      expect(data.map(({ payslip: { id } }) => id)).toEqual([kellerId]);
    });

    test("returns nothing for a batch without payslips", async () => {
      expect(await list({ foreignKeyId: emptyBatchId })).toEqual([]);
    });

    test("returns nothing to a user outside the organization", async () => {
      expect(await list({ userId: TEST_OTHER_USER_ID })).toEqual([]);
    });

    describe("count", () => {
      const listWithCount = (pagination: { limit: number; offset: number }) =>
        DbCollectionPayslipSummaries.create({
          db,
          userId: TEST_USER_ID,
          foreignKeyId: batchId,
        }).list({
          pagination,
          sort: { field: "createdAt", direction: "asc" },
          count: { mode: "exact" },
        });

      test("returns the total of the payslips of the batch beyond the page", async () => {
        const result = await listWithCount({ limit: 1, offset: 0 });

        if (result.status === "error") {
          throw result.err;
        }

        expect(result.result.data).toHaveLength(1);
        expect(result.result.pagination).toEqual({ total: 2 });
      });

      test("returns the total of a page without payslips", async () => {
        const result = await listWithCount({ limit: 100, offset: 100 });

        expect(result).toEqual({
          status: "success",
          result: { data: [], pagination: { total: 2 } },
        });
      });
    });

    test("returns a ZodError Result for an unknown sort field", async () => {
      const result = await DbCollectionPayslipSummaries.create({
        db,
        userId: TEST_USER_ID,
        foreignKeyId: batchId,
      }).list({
        pagination: { limit: 100, offset: 0 },
        sort: { field: "nope", direction: "asc" },
      });

      if (result.status === "success") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.err).toBeInstanceOf(z.ZodError);
    });
  });
});
