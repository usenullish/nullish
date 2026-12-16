import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  spyOn,
  test,
} from "bun:test";
import { eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { assertNonNullish } from "@usenullish/nullish-common";
import {
  BatchStatus,
  CivilStatus,
  DbSchema,
  LegalSex,
  PayslipStatus,
} from "@usenullish/nullish-schema/db";
import { envDbUrl } from "@usenullish/nullish-env";
import { DbBatches, DbCollectionBatches } from "../../../src/payroll/records/batches";
import {
  createOrganization,
  resetDb,
  seedUsers,
  TEST_MISSING_ID,
  TEST_OTHER_USER_ID,
  TEST_USER_ID,
  insertEmployment,
  workingScheduleIdOf,
} from "../../_test-utils";

const batches = DbSchema.Payroll.Batches.BatchesSchema;
const employees = DbSchema.Payroll.Employees.EmployeesSchema;
const positions = DbSchema.Payroll.Employments.PositionsSchema;
const payslips = DbSchema.Payroll.Payslips.PayslipsSchema;

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const march = { startOn: new Date("2026-03-01"), endOn: new Date("2026-03-31") };

const seedBatch = async ({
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

const seedPayslip = async ({
  organizationId,
  batchId,
  status = PayslipStatus.DRAFT,
}: {
  organizationId: string;
  batchId: string;
  status?: PayslipStatus;
}): Promise<string> => {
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

  if (status !== PayslipStatus.DRAFT) {
    await db.update(payslips).set({ status }).where(eq(payslips.id, payslip.id));
  }

  return payslip.id;
};

describe("batches", () => {
  let orgId: string;
  let otherOrgId: string;
  let store: DbBatches;
  let collectionStore: DbCollectionBatches;
  let batchId: string;
  let otherBatchId: string;

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);

    orgId = await createOrganization(db, TEST_USER_ID);
    otherOrgId = await createOrganization(db, TEST_OTHER_USER_ID);

    store = DbBatches.create({ db, userId: TEST_USER_ID });
    collectionStore = DbCollectionBatches.create({
      db,
      userId: TEST_USER_ID,
      foreignKeyId: orgId,
    });
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  beforeEach(async () => {
    await db.execute(sql`TRUNCATE payroll.batches CASCADE;`);
    batchId = await seedBatch({ organizationId: orgId });
    otherBatchId = await seedBatch({ organizationId: otherOrgId });
  });

  describe("find", () => {
    test("returns the batch of the caller's organization", async () => {
      const result = await store.find({ pKey: batchId });

      if (result.status === "error") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.result).toMatchObject({
        id: batchId,
        organizationId: orgId,
        status: BatchStatus.DRAFT,
        ...march,
      });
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

  describe("update", () => {
    test("moves a batch without payslips to another month and bumps the version", async () => {
      const result = await store.update({
        pKey: batchId,
        values: { version: 1, startOn: new Date("2026-04-01"), endOn: new Date("2026-04-30") },
      });

      if (result.status === "error") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.result.startOn).toEqual(new Date("2026-04-01"));
      expect(result.result.endOn).toEqual(new Date("2026-04-30"));
      expect(result.result.version).toBe(2);
    });

    test("closes a batch without payslips", async () => {
      const result = await store.update({
        pKey: batchId,
        values: { version: 1, status: BatchStatus.ISSUED },
      });

      if (result.status === "error") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.result.status).toBe(BatchStatus.ISSUED);
    });

    test("closes a batch whose payslips are all issued", async () => {
      await seedPayslip({ organizationId: orgId, batchId, status: PayslipStatus.ISSUED });

      const result = await store.update({
        pKey: batchId,
        values: { version: 1, status: BatchStatus.ISSUED },
      });

      expect(result.status).toBe("success");
    });

    test("returns an error Result on a stale version", async () => {
      const result = await store.update({
        pKey: batchId,
        values: { version: 999, status: BatchStatus.ISSUED },
      });

      expect(result.status).toBe("error");
    });

    test("returns an error Result for a batch of another organization", async () => {
      const result = await store.update({
        pKey: otherBatchId,
        values: { version: 1, status: BatchStatus.ISSUED },
      });

      expect(result.status).toBe("error");
    });

    describe("errors", () => {
      let consoleErrorSpy: ReturnType<typeof spyOn>;

      beforeEach(() => {
        consoleErrorSpy = spyOn(console, "error").mockImplementation(() => {});
      });

      afterEach(() => {
        consoleErrorSpy.mockRestore();
      });

      test("returns an error for dates that are not a calendar month", async () => {
        const result = await store.update({
          pKey: batchId,
          values: { version: 1, endOn: new Date("2026-03-30") },
        });

        expect(result.status).toBe("error");
      });

      test("returns an error for moving a batch with payslips", async () => {
        await seedPayslip({ organizationId: orgId, batchId });

        const result = await store.update({
          pKey: batchId,
          values: { version: 1, startOn: new Date("2026-04-01"), endOn: new Date("2026-04-30") },
        });

        expect(result.status).toBe("error");
      });

      test("returns an error for closing a batch with a draft payslip", async () => {
        await seedPayslip({ organizationId: orgId, batchId });

        const result = await store.update({
          pKey: batchId,
          values: { version: 1, status: BatchStatus.ISSUED },
        });

        expect(result.status).toBe("error");
      });

      test("returns an error for setting an issued batch back to draft", async () => {
        await db.update(batches).set({ status: BatchStatus.ISSUED }).where(eq(batches.id, batchId));

        const result = await store.update({
          pKey: batchId,
          values: { version: 1, status: BatchStatus.DRAFT },
        });

        expect(result.status).toBe("error");
      });
    });
  });

  describe("delete", () => {
    test("deletes a batch without payslips and returns it", async () => {
      const result = await store.delete({ pKey: batchId });

      if (result.status === "error") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.result?.id).toBe(batchId);
      expect(await store.find({ pKey: batchId })).toEqual({ status: "success", result: undefined });
    });

    test("deletes a batch with its draft payslips", async () => {
      await seedPayslip({ organizationId: orgId, batchId });
      await seedPayslip({ organizationId: orgId, batchId });

      const result = await store.delete({ pKey: batchId });

      expect(result.status).toBe("success");
      expect(await db.select().from(payslips).where(eq(payslips.batchId, batchId))).toEqual([]);
    });

    test("deletes an issued batch without payslips", async () => {
      await db.update(batches).set({ status: BatchStatus.ISSUED }).where(eq(batches.id, batchId));

      const result = await store.delete({ pKey: batchId });

      expect(result.status).toBe("success");
    });

    test("resolves to undefined and keeps a batch of another organization", async () => {
      const result = await store.delete({ pKey: otherBatchId });

      expect(result).toEqual({ status: "success", result: undefined });

      const found = await DbBatches.create({ db, userId: TEST_OTHER_USER_ID }).find({
        pKey: otherBatchId,
      });

      if (found.status === "error") {
        expect(true).toBeFalse();
        return;
      }

      expect(found.result?.id).toBe(otherBatchId);
    });

    describe("errors", () => {
      let consoleErrorSpy: ReturnType<typeof spyOn>;

      beforeEach(() => {
        consoleErrorSpy = spyOn(console, "error").mockImplementation(() => {});
      });

      afterEach(() => {
        consoleErrorSpy.mockRestore();
      });

      test("returns an error and keeps a batch with an issued payslip", async () => {
        await seedPayslip({ organizationId: orgId, batchId, status: PayslipStatus.ISSUED });

        const result = await store.delete({ pKey: batchId });

        expect(result.status).toBe("error");
        expect(await store.find({ pKey: batchId })).toMatchObject({ result: { id: batchId } });
      });

      test("returns an error and keeps the draft payslips of a batch with an issued one", async () => {
        const draftId = await seedPayslip({ organizationId: orgId, batchId });
        await seedPayslip({ organizationId: orgId, batchId, status: PayslipStatus.ISSUED });

        const result = await store.delete({ pKey: batchId });

        expect(result.status).toBe("error");
        expect(await db.select().from(payslips).where(eq(payslips.id, draftId))).toHaveLength(1);
      });
    });
  });

  describe("list", () => {
    test("returns only the batches of the parent organization", async () => {
      const result = await collectionStore.list({
        pagination: { limit: 100, offset: 0 },
        sort: { field: "createdAt", direction: "asc" },
      });

      if (result.status === "error") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.result.data.map(({ id }) => id)).toEqual([batchId]);
    });

    test("sorts the batches by month", async () => {
      const januaryId = await seedBatch({
        organizationId: orgId,
        startOn: new Date("2026-01-01"),
        endOn: new Date("2026-01-31"),
      });
      const aprilId = await seedBatch({
        organizationId: orgId,
        startOn: new Date("2026-04-01"),
        endOn: new Date("2026-04-30"),
      });

      const result = await collectionStore.list({
        pagination: { limit: 100, offset: 0 },
        sort: { field: "startOn", direction: "desc" },
      });

      if (result.status === "error") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.result.data.map(({ id }) => id)).toEqual([aprilId, batchId, januaryId]);
    });

    test("lists two batches of the same month", async () => {
      const secondId = await seedBatch({ organizationId: orgId });

      const result = await collectionStore.list({
        pagination: { limit: 100, offset: 0 },
        sort: { field: "createdAt", direction: "asc" },
      });

      if (result.status === "error") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.result.data.map(({ id }) => id)).toEqual([batchId, secondId]);
    });

    test("pages the batches", async () => {
      await seedBatch({
        organizationId: orgId,
        startOn: new Date("2026-04-01"),
        endOn: new Date("2026-04-30"),
      });

      const result = await collectionStore.list({
        pagination: { limit: 1, offset: 1 },
        sort: { field: "startOn", direction: "desc" },
      });

      if (result.status === "error") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.result.data.map(({ id }) => id)).toEqual([batchId]);
    });
  });

  describe("insert", () => {
    test("stamps the parent organization id and returns a draft batch", async () => {
      const result = await collectionStore.insert({
        values: { startOn: new Date("2026-04-01"), endOn: new Date("2026-04-30") },
      });

      if (result.status === "error") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.result).toMatchObject({
        organizationId: orgId,
        status: BatchStatus.DRAFT,
        startOn: new Date("2026-04-01"),
        endOn: new Date("2026-04-30"),
      });
    });

    test("inserts February", async () => {
      const result = await collectionStore.insert({
        values: { startOn: new Date("2026-02-01"), endOn: new Date("2026-02-28") },
      });

      expect(result.status).toBe("success");
    });

    test("inserts a second batch for the same month", async () => {
      const result = await collectionStore.insert({ values: march });

      if (result.status === "error") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.result.id).not.toBe(batchId);
    });

    describe("errors", () => {
      let consoleErrorSpy: ReturnType<typeof spyOn>;

      beforeEach(() => {
        consoleErrorSpy = spyOn(console, "error").mockImplementation(() => {});
      });

      afterEach(() => {
        consoleErrorSpy.mockRestore();
      });

      test("returns an error for dates that are not a calendar month", async () => {
        const result = await collectionStore.insert({
          values: { startOn: new Date("2026-03-15"), endOn: new Date("2026-04-14") },
        });

        expect(result.status).toBe("error");
      });

      test("returns an error for a batch ending before the end of its month", async () => {
        const result = await collectionStore.insert({
          values: { startOn: new Date("2026-03-01"), endOn: new Date("2026-03-30") },
        });

        expect(result.status).toBe("error");
      });

      test("returns an error for a batch over two months", async () => {
        const result = await collectionStore.insert({
          values: { startOn: new Date("2026-03-01"), endOn: new Date("2026-04-30") },
        });

        expect(result.status).toBe("error");
      });

      test("returns an error when the caller is not a member of the organization", async () => {
        const outsiderStore = DbCollectionBatches.create({
          db,
          userId: TEST_OTHER_USER_ID,
          foreignKeyId: orgId,
        });

        const result = await outsiderStore.insert({ values: march });

        expect(result.status).toBe("error");
      });
    });
  });
});
