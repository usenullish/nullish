import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { asc, desc, eq } from "drizzle-orm";
import { assertNonNullish } from "@usenullish/nullish-common";
import { envDbUrl } from "@usenullish/nullish-env";
import { CivilStatus, DbSchema, LegalSex, PayslipStatus } from "@usenullish/nullish-schema/db";
import {
  findPayslip,
  getPayslip,
  getPayslipAggregates,
  listPayslips,
  listPayslipsByBankRelations,
  listPayslipsByIds,
  updatePayslip,
  updatePayslipsStatus,
} from "../../../src/payroll/_helpers/payslips";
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
const employeeBankRelations = DbSchema.Payroll.BankRelations.EmployeeBankRelationsSchema;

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
  iban,
}: {
  organizationId: string;
  batchId: string;
  lastName: string;
  startOn?: Date;
  endOn?: Date;
  iban?: string;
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

  const [employeeBankRelation] =
    iban === undefined
      ? []
      : await db
          .insert(employeeBankRelations)
          .values({ organizationId, employeeId: employee.id, name: "Salary", iban })
          .returning();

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
      bankRelationId: employeeBankRelation?.id,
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

  const get = (args: Omit<Parameters<typeof getPayslip>[0], "tx">) =>
    db.transaction((tx) => getPayslip({ tx, ...args }));

  const getAggregates = (args: Omit<Parameters<typeof getPayslipAggregates>[0], "tx">) =>
    db.transaction((tx) => getPayslipAggregates({ tx, ...args }));

  const update = (args: Omit<Parameters<typeof updatePayslip>[0], "tx">) =>
    db.transaction((tx) => updatePayslip({ tx, ...args }));

  const listByBankRelations = (
    args: Omit<Parameters<typeof listPayslipsByBankRelations>[0], "tx">,
  ) => db.transaction((tx) => listPayslipsByBankRelations({ tx, ...args }));

  const listByIds = (args: Omit<Parameters<typeof listPayslipsByIds>[0], "tx">) =>
    db.transaction((tx) => listPayslipsByIds({ tx, ...args }));

  let organizationId: string;
  let batchId: string;
  let emptyBatchId: string;
  let musterId: string;
  let kellerId: string;
  let aprilPayslipId: string;

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);

    organizationId = await createOrganization(db, TEST_USER_ID);

    batchId = await insertBatch({ organizationId });
    emptyBatchId = await insertBatch({ organizationId });
    const aprilBatchId = await insertBatch({ organizationId, ...april });

    musterId = await createPayslip({ organizationId, batchId, lastName: "Muster" });
    kellerId = await createPayslip({ organizationId, batchId, lastName: "Keller" });
    await db
      .update(payslips)
      .set({ status: PayslipStatus.ISSUED })
      .where(eq(payslips.id, kellerId));

    aprilPayslipId = await createPayslip({
      organizationId,
      batchId: aprilBatchId,
      lastName: "Other",
      ...april,
    });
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

  describe("getPayslip", () => {
    test("returns the payslip", async () => {
      expect(await get({ id: kellerId })).toMatchObject({
        id: kellerId,
        batchId,
        status: PayslipStatus.ISSUED,
        currency: "CHF",
        ...march,
      });
    });

    test("returns the payslip with a lock", async () => {
      expect(await get({ id: musterId, lock: "no key update" })).toMatchObject({ id: musterId });
    });

    test("throws for a missing payslip", async () => {
      await expect(get({ id: TEST_MISSING_ID })).rejects.toThrow();
    });
  });

  describe("getPayslipAggregates", () => {
    test("returns the aggregates of the payslip", async () => {
      expect(await getAggregates({ payslipId: musterId })).toMatchObject({
        payslipId: musterId,
        grossAmount: 0n,
        toPayAmount: 0n,
      });
    });

    test("throws for a missing payslip", async () => {
      await expect(getAggregates({ payslipId: TEST_MISSING_ID })).rejects.toThrow();
    });
  });

  describe("updatePayslip", () => {
    test("updates the status of the payslip", async () => {
      const payslipId = await createPayslip({
        organizationId,
        batchId: await insertBatch({ organizationId }),
        lastName: "Meier",
      });

      const payslip = await update({ id: payslipId, values: { status: PayslipStatus.ISSUED } });

      expect(payslip).toMatchObject({ id: payslipId, status: PayslipStatus.ISSUED });

      const [row] = await db.select().from(payslips).where(eq(payslips.id, payslipId));
      expect(row?.status).toBe(PayslipStatus.ISSUED);
    });

    test("throws for a missing payslip", async () => {
      await expect(
        update({ id: TEST_MISSING_ID, values: { status: PayslipStatus.ISSUED } }),
      ).rejects.toThrow();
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

  describe("listPayslipsByIds", () => {
    test("returns the payslips of the batch with the given ids", async () => {
      const data = await listByIds({ batchId, ids: [musterId, kellerId] });

      expect(data.map(({ id }) => id).sort()).toEqual([musterId, kellerId].sort());
    });

    test("returns only the payslips of the given ids", async () => {
      const data = await listByIds({ batchId, ids: [kellerId] });

      expect(data.map(({ id }) => id)).toEqual([kellerId]);
    });

    test("ignores the payslips of another batch", async () => {
      const data = await listByIds({ batchId, ids: [musterId, aprilPayslipId] });

      expect(data.map(({ id }) => id)).toEqual([musterId]);
    });

    test("returns nothing for a missing payslip", async () => {
      expect(await listByIds({ batchId, ids: [TEST_MISSING_ID] })).toEqual([]);
    });

    test("returns nothing for a missing batch", async () => {
      expect(await listByIds({ batchId: TEST_MISSING_ID, ids: [musterId] })).toEqual([]);
    });
  });

  describe("listPayslipsByBankRelations", () => {
    let issuedId: string;
    let draftId: string;
    let otherIssuedId: string;

    const bankRelationIdOf = async (payslipId: string): Promise<string> => {
      const [row] = await db.select().from(payslips).where(eq(payslips.id, payslipId));
      assertNonNullish(row?.bankRelationId);
      return row.bankRelationId;
    };

    beforeAll(async () => {
      const bankBatchId = await insertBatch({ organizationId });

      issuedId = await createPayslip({
        organizationId,
        batchId: bankBatchId,
        lastName: "Issued",
        iban: "CH9300762011623852957",
      });
      draftId = await createPayslip({
        organizationId,
        batchId: bankBatchId,
        lastName: "Draft",
        iban: "CH5604835012345678009",
      });
      otherIssuedId = await createPayslip({
        organizationId,
        batchId: bankBatchId,
        lastName: "Other",
        iban: "CH4431999123000889012",
      });

      await db
        .update(payslips)
        .set({ status: PayslipStatus.ISSUED })
        .where(eq(payslips.id, issuedId));
      await db
        .update(payslips)
        .set({ status: PayslipStatus.ISSUED })
        .where(eq(payslips.id, otherIssuedId));
    });

    test("returns the payslips of the bank relations in the given statuses", async () => {
      const result = await listByBankRelations({
        organizationId,
        bankRelationIds: [await bankRelationIdOf(issuedId), await bankRelationIdOf(draftId)],
        statuses: [PayslipStatus.ISSUED],
      });

      expect(result.map(({ id }) => id)).toEqual([issuedId]);
    });

    test("returns the payslips of each given status", async () => {
      const result = await listByBankRelations({
        organizationId,
        bankRelationIds: [await bankRelationIdOf(issuedId), await bankRelationIdOf(draftId)],
        statuses: [PayslipStatus.ISSUED, PayslipStatus.DRAFT],
      });

      expect(result.map(({ id }) => id).sort()).toEqual([issuedId, draftId].sort());
    });

    test("returns nothing for a missing bank relation", async () => {
      expect(
        await listByBankRelations({
          organizationId,
          bankRelationIds: [TEST_MISSING_ID],
          statuses: [PayslipStatus.ISSUED],
        }),
      ).toEqual([]);
    });

    test("returns nothing for another organization", async () => {
      const otherOrganizationId = await createOrganization(db, TEST_USER_ID);

      expect(
        await listByBankRelations({
          organizationId: otherOrganizationId,
          bankRelationIds: [await bankRelationIdOf(issuedId)],
          statuses: [PayslipStatus.ISSUED],
        }),
      ).toEqual([]);
    });
  });

  describe("updatePayslipsStatus", () => {
    let marchId: string;
    let firstId: string;
    let secondId: string;

    const updateStatus = (args: Omit<Parameters<typeof updatePayslipsStatus>[0], "tx">) =>
      db.transaction((tx) => updatePayslipsStatus({ tx, ...args }));

    const draftToIssued = { from: PayslipStatus.DRAFT, to: PayslipStatus.ISSUED };
    const issuedToPaid = { from: PayslipStatus.ISSUED, to: PayslipStatus.PAID };

    const statusById = async (id: string) => (await get({ id })).status;

    beforeEach(async () => {
      const newOrganizationId = await createOrganization(db, TEST_USER_ID);
      marchId = await insertBatch({ organizationId: newOrganizationId });
      firstId = await createPayslip({
        organizationId: newOrganizationId,
        batchId: marchId,
        lastName: "Muster",
      });
      secondId = await createPayslip({
        organizationId: newOrganizationId,
        batchId: marchId,
        lastName: "Keller",
      });
    });

    test("updates and returns the given payslips", async () => {
      const updated = await updateStatus({
        batchId: marchId,
        ids: [firstId, secondId],
        ...draftToIssued,
      });

      expect(updated.map(({ id }) => id).toSorted()).toEqual([firstId, secondId].toSorted());
      expect(await statusById(firstId)).toBe(PayslipStatus.ISSUED);
      expect(await statusById(secondId)).toBe(PayslipStatus.ISSUED);
    });

    test("leaves the payslips not given as they are", async () => {
      await updateStatus({ batchId: marchId, ids: [firstId], ...draftToIssued });

      expect(await statusById(secondId)).toBe(PayslipStatus.DRAFT);
    });

    test("skips the payslips in another status", async () => {
      await updateStatus({ batchId: marchId, ids: [firstId], ...draftToIssued });

      const updated = await updateStatus({
        batchId: marchId,
        ids: [firstId, secondId],
        ...issuedToPaid,
      });

      expect(updated.map(({ id }) => id)).toEqual([firstId]);
      expect(await statusById(firstId)).toBe(PayslipStatus.PAID);
      expect(await statusById(secondId)).toBe(PayslipStatus.DRAFT);
    });

    test("skips the payslips of another batch", async () => {
      expect(
        await updateStatus({ batchId: emptyBatchId, ids: [firstId], ...draftToIssued }),
      ).toEqual([]);
      expect(await statusById(firstId)).toBe(PayslipStatus.DRAFT);
    });

    test("throws from draft to paid", async () => {
      expect(
        updateStatus({
          batchId: marchId,
          ids: [firstId],
          from: PayslipStatus.DRAFT,
          to: PayslipStatus.PAID,
        }),
      ).rejects.toThrow();
    });
  });
});
