import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { and, eq } from "drizzle-orm";
import * as z from "zod";
import { assertNonNullish } from "@usenullish/nullish-common";
import { envDbUrl } from "@usenullish/nullish-env";
import { BatchStatus, CivilStatus, DbSchema, LegalSex } from "@usenullish/nullish-schema/db";
import {
  DbBatchSummaries,
  DbCollectionBatchSummaries,
} from "../../../src/payroll/composites/batch-summaries";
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
const lines = DbSchema.Payroll.Payslips.PayslipLinesSchema;
const wageTypes = DbSchema.Payroll.WageTypes.WageTypesSchema;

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

const createPayslipWithLine = async ({
  organizationId,
  batchId,
  unitPrice,
}: {
  organizationId: string;
  batchId: string;
  unitPrice: bigint;
}) => {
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
      batchId,
      employmentId,
      positionId: position.id,
      ...march,
      currency: "CHF",
    })
    .returning();
  assertNonNullish(payslip);

  const [wageType] = await db
    .select({ id: wageTypes.id })
    .from(wageTypes)
    .where(and(eq(wageTypes.organizationId, organizationId), eq(wageTypes.code, "1000")));
  assertNonNullish(wageType);

  await db.insert(lines).values({
    organizationId,
    payslipId: payslip.id,
    wageTypeId: wageType.id,
    quantity: 1,
    unitPrice,
  });
};

const seed = async (): Promise<{
  orgId: string;
  marchId: string;
  aprilId: string;
  otherBatchId: string;
}> => {
  const orgId = await createOrganization(db, TEST_USER_ID);
  const otherOrgId = await createOrganization(db, TEST_OTHER_USER_ID);

  const marchId = await insertBatch({ organizationId: orgId });
  await createPayslipWithLine({ organizationId: orgId, batchId: marchId, unitPrice: 600_000n });

  const aprilId = await insertBatch({ organizationId: orgId, ...april });
  await db.update(batches).set({ status: BatchStatus.ISSUED }).where(eq(batches.id, aprilId));

  const otherBatchId = await insertBatch({ organizationId: otherOrgId });

  return { orgId, marchId, aprilId, otherBatchId };
};

describe("payroll/composites/batch-summaries", () => {
  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  describe("find", () => {
    let marchId: string;
    let otherBatchId: string;
    let store: DbBatchSummaries;

    beforeAll(async () => {
      ({ marchId, otherBatchId } = await seed());

      store = DbBatchSummaries.create({ db, userId: TEST_USER_ID });
    });

    test("returns the summary of a batch of the caller's organization", async () => {
      const result = await store.find({ pKey: marchId });

      if (result.status === "error") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.result?.batch).toMatchObject({ id: marchId, status: BatchStatus.DRAFT });
      expect(result.result?.payslips).toEqual({ count: 1, drafts: 1 });
      expect(result.result?.baseCurrency).toBe("CHF");
      expect(result.result?.totals).toEqual({ gross: 600_000n, toPay: 600_000n });
    });

    test("resolves to undefined for a batch of another organization", async () => {
      const result = await store.find({ pKey: otherBatchId });

      expect(result).toEqual({ status: "success", result: undefined });
    });

    test("resolves to undefined when nothing matches", async () => {
      const result = await store.find({ pKey: TEST_MISSING_ID });

      expect(result).toEqual({ status: "success", result: undefined });
    });
  });

  describe("list", () => {
    let orgId: string;
    let marchId: string;
    let aprilId: string;

    beforeAll(async () => {
      ({ orgId, marchId, aprilId } = await seed());
    });

    const list = async ({
      userId = TEST_USER_ID,
      organizationId = orgId,
      limit = 100,
      offset = 0,
      filters,
    }: {
      userId?: string;
      organizationId?: string;
      limit?: number;
      offset?: number;
      filters?: { status?: BatchStatus; year?: number };
    } = {}) => {
      const result = await DbCollectionBatchSummaries.create({
        db,
        userId,
        foreignKeyId: organizationId,
      }).list({
        pagination: { limit, offset },
        sort: { field: "startOn", direction: "desc" },
        filters,
      });

      if (result.status === "error") {
        throw result.err;
      }

      return result.result.data;
    };

    test("returns the summaries of the batches of the parent organization", async () => {
      const data = await list();

      expect(data.map(({ batch: { id } }) => id)).toEqual([aprilId, marchId]);
      expect(data.map(({ payslips }) => payslips)).toEqual([
        { count: 0, drafts: 0 },
        { count: 1, drafts: 1 },
      ]);
      expect(data.map(({ totals: { gross } }) => gross)).toEqual([0n, 600_000n]);
    });

    test("filters the draft batches", async () => {
      const data = await list({ filters: { status: BatchStatus.DRAFT } });

      expect(data.map(({ batch: { id } }) => id)).toEqual([marchId]);
    });

    test("filters the issued batches", async () => {
      const data = await list({ filters: { status: BatchStatus.ISSUED } });

      expect(data.map(({ batch: { id } }) => id)).toEqual([aprilId]);
    });

    test("filters the batches of a year, from its first to its last month", async () => {
      const organizationId = await createOrganization(db, TEST_USER_ID);

      const insertMonth = async ({ startOn, endOn }: { startOn: string; endOn: string }) =>
        await insertBatch({ organizationId, startOn: new Date(startOn), endOn: new Date(endOn) });

      await insertMonth({ startOn: "2025-12-01", endOn: "2025-12-31" });
      const januaryId = await insertMonth({ startOn: "2026-01-01", endOn: "2026-01-31" });
      const decemberId = await insertMonth({ startOn: "2026-12-01", endOn: "2026-12-31" });
      await insertMonth({ startOn: "2027-01-01", endOn: "2027-01-31" });

      const data = await list({ organizationId, filters: { year: 2026 } });

      expect(data.map(({ batch: { id } }) => id)).toEqual([decemberId, januaryId]);
    });

    test("combines the year and the status", async () => {
      const draft2026 = await list({ filters: { status: BatchStatus.DRAFT, year: 2026 } });
      const draft2025 = await list({ filters: { status: BatchStatus.DRAFT, year: 2025 } });

      expect(draft2026.map(({ batch: { id } }) => id)).toEqual([marchId]);
      expect(draft2025).toEqual([]);
    });

    test("pages the batches", async () => {
      const data = await list({ limit: 1, offset: 1 });

      expect(data.map(({ batch: { id } }) => id)).toEqual([marchId]);
    });

    test("returns an empty list for an organization without batches", async () => {
      const emptyOrgId = await createOrganization(db, TEST_USER_ID);

      expect(await list({ organizationId: emptyOrgId })).toEqual([]);
    });

    test("returns nothing to a user outside the organization", async () => {
      expect(await list({ userId: TEST_OTHER_USER_ID })).toEqual([]);
    });

    describe("count", () => {
      const listWithCount = ({
        pagination,
        filters,
      }: {
        pagination: { limit: number; offset: number };
        filters?: { status?: BatchStatus; year?: number };
      }) =>
        DbCollectionBatchSummaries.create({
          db,
          userId: TEST_USER_ID,
          foreignKeyId: orgId,
        }).list({
          pagination,
          sort: { field: "startOn", direction: "desc" },
          filters,
          count: { mode: "exact" },
        });

      test("returns the total of the batches beyond the page", async () => {
        const result = await listWithCount({ pagination: { limit: 1, offset: 0 } });

        if (result.status === "error") {
          throw result.err;
        }

        expect(result.result.data).toHaveLength(1);
        expect(result.result.pagination).toEqual({ total: 2 });
      });

      test("counts only the batches matching the filters", async () => {
        const result = await listWithCount({
          pagination: { limit: 100, offset: 0 },
          filters: { status: BatchStatus.DRAFT, year: 2026 },
        });

        if (result.status === "error") {
          throw result.err;
        }

        expect(result.result.pagination).toEqual({ total: 1 });
      });

      test("returns the total of a page without batches", async () => {
        const result = await listWithCount({ pagination: { limit: 100, offset: 100 } });

        expect(result).toEqual({
          status: "success",
          result: { data: [], pagination: { total: 2 } },
        });
      });
    });

    test("returns a ZodError Result for an unknown sort field", async () => {
      const result = await DbCollectionBatchSummaries.create({
        db,
        userId: TEST_USER_ID,
        foreignKeyId: orgId,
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
