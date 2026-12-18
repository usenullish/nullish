import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { listPayslipAggregates, listPayslipsByIds } from "../../src";
import {
  createBatch,
  createEmployee,
  createEmployment,
  createOrganization,
  createPayslip,
  createPayslipLine,
  openTestDb,
  resetDb,
  seedUser,
} from "../_test-utils";

const instance = await openTestDb();
const db = instance.connection;

describe("payslips", () => {
  let organizationId: string;
  let batchId: string;
  let payslipId: string;
  let otherPayslipId: string;

  const createEmployeePayslip = async (): Promise<string> => {
    const employeeId = await createEmployee({ db, organizationId });
    const employment = await createEmployment({ db, organizationId, employeeId });

    return await createPayslip({ db, organizationId, batchId, ...employment });
  };

  beforeAll(async () => {
    await resetDb({ db });
    await seedUser({ db });
  });

  afterAll(async () => {
    await resetDb({ db });
    await instance.close();
  });

  beforeEach(async () => {
    organizationId = await createOrganization({ db });
    batchId = await createBatch({ db, organizationId });
    payslipId = await createEmployeePayslip();
    otherPayslipId = await createEmployeePayslip();
  });

  describe("listPayslipsByIds", () => {
    test("returns the payslips of the ids", async () => {
      const payslips = await db.transaction((tx) =>
        listPayslipsByIds({ tx, batchId, ids: [payslipId, otherPayslipId] }),
      );

      expect(payslips.map(({ id }) => id).toSorted()).toEqual(
        [payslipId, otherPayslipId].toSorted(),
      );
    });

    test("ignores the other payslips of the batch", async () => {
      const payslips = await db.transaction((tx) =>
        listPayslipsByIds({ tx, batchId, ids: [payslipId] }),
      );

      expect(payslips.map(({ id }) => id)).toEqual([payslipId]);
    });

    test("ignores a payslip of another batch", async () => {
      const otherBatchId = await createBatch({
        db,
        organizationId,
        startOn: new Date("2026-04-01"),
        endOn: new Date("2026-04-30"),
      });

      const payslips = await db.transaction((tx) =>
        listPayslipsByIds({ tx, batchId: otherBatchId, ids: [payslipId] }),
      );

      expect(payslips).toEqual([]);
    });

    test("returns nothing for a missing payslip", async () => {
      const payslips = await db.transaction((tx) =>
        listPayslipsByIds({ tx, batchId, ids: [crypto.randomUUID()] }),
      );

      expect(payslips).toEqual([]);
    });

    test("returns nothing for a missing batch", async () => {
      const payslips = await db.transaction((tx) =>
        listPayslipsByIds({ tx, batchId: crypto.randomUUID(), ids: [payslipId] }),
      );

      expect(payslips).toEqual([]);
    });
  });

  describe("listPayslipAggregates", () => {
    test("returns the totals of the payslips only", async () => {
      await createPayslipLine({
        db,
        organizationId,
        payslipId,
        code: "1000",
        unitPrice: 500_000n,
      });
      await createPayslipLine({ db, organizationId, payslipId, code: "6000", unitPrice: 10_000n });
      await createPayslipLine({
        db,
        organizationId,
        payslipId: otherPayslipId,
        code: "1000",
        unitPrice: 700_000n,
      });

      const aggregates = await db.transaction((tx) =>
        listPayslipAggregates({ tx, payslipIds: [payslipId] }),
      );

      expect(aggregates).toHaveLength(1);
      expect(aggregates[0]).toMatchObject({
        payslipId,
        grossAmount: 500_000n,
        toPayAmount: 510_000n,
      });
    });
  });
});
