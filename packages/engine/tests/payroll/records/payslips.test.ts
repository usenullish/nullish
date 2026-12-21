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
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { eq } from "drizzle-orm";
import { assertNonNullish } from "@usenullish/nullish-common";
import { envDbUrl } from "@usenullish/nullish-env";
import { CivilStatus, DbSchema, LegalSex, PayslipStatus } from "@usenullish/nullish-schema/db";
import { DbCollectionPayslips, DbPayslips } from "../../../src/payroll/records/payslips";
import { EngineError } from "../../../src/errors";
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

describe("payroll/records/payslips", () => {
  let orgId: string;
  let payslipId: string;

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);

    orgId = await createOrganization(db, TEST_USER_ID);
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  beforeEach(async () => {
    payslipId = await createPayslip(orgId);
  });

  const store = (userId = TEST_USER_ID) => DbPayslips.create({ db, userId });

  const read = async () => {
    const [row] = await db.select().from(payslips).where(eq(payslips.id, payslipId));
    return row;
  };

  const issue = () =>
    db.update(payslips).set({ status: PayslipStatus.ISSUED }).where(eq(payslips.id, payslipId));

  describe("find", () => {
    test("returns the payslip", async () => {
      const result = await store().find({ pKey: payslipId });

      expect(result.status === "success" && result.result?.id).toBe(payslipId);
    });

    test("returns undefined to a user outside the organization", async () => {
      const result = await store(TEST_OTHER_USER_ID).find({ pKey: payslipId });

      expect(result.status === "success" && result.result).toBeUndefined();
    });
  });

  describe("list", () => {
    const list = ({
      userId = TEST_USER_ID,
      foreignKeyId = orgId,
    }: { userId?: string; foreignKeyId?: string } = {}) =>
      DbCollectionPayslips.create({ db, userId, foreignKeyId }).list({
        pagination: { limit: 100, offset: 0 },
        sort: { field: "createdAt", direction: "asc" },
      });

    test("returns the payslips of the organization", async () => {
      const result = await list();

      if (result.status === "error") {
        throw result.err;
      }

      expect(result.result.data.map(({ id }) => id)).toContain(payslipId);
    });

    test("returns none of the payslips of another organization", async () => {
      const result = await list({ foreignKeyId: await createOrganization(db, TEST_USER_ID) });

      expect(result).toEqual({ status: "success", result: { data: [] } });
    });

    test("returns nothing to a user outside the organization", async () => {
      const result = await list({ userId: TEST_OTHER_USER_ID });

      expect(result).toEqual({ status: "success", result: { data: [] } });
    });
  });

  describe("insert", () => {
    test("is not supported", async () => {
      const result = await DbCollectionPayslips.create({
        db,
        userId: TEST_USER_ID,
        foreignKeyId: orgId,
      }).insert({
        values: {
          batchId: crypto.randomUUID(),
          employmentId: crypto.randomUUID(),
          positionId: crypto.randomUUID(),
          ...march,
          currency: "CHF",
        },
      });

      if (result.status === "success") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.err).toBeInstanceOf(EngineError);
    });
  });

  describe("update", () => {
    test("returns an EngineError and keeps the payslip", async () => {
      const payslip = await read();
      assertNonNullish(payslip);

      const result = await store().update({
        pKey: payslipId,
        values: { version: payslip.version, currency: "EUR" },
      });

      if (result.status === "success") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.err).toBeInstanceOf(EngineError);
      expect((await read())?.currency).toBe("CHF");
    });
  });

  describe("delete", () => {
    test("deletes a draft payslip", async () => {
      const result = await store().delete({ pKey: payslipId });

      expect(result.status === "success" && result.result?.id).toBe(payslipId);
      expect(await read()).toBeUndefined();
    });

    test("returns undefined for a missing payslip", async () => {
      const result = await store().delete({ pKey: TEST_MISSING_ID });

      expect(result.status === "success" && result.result).toBeUndefined();
    });

    test("deletes nothing for a user outside the organization", async () => {
      const result = await store(TEST_OTHER_USER_ID).delete({ pKey: payslipId });

      expect(result.status === "success" && result.result).toBeUndefined();
      expect(await read()).toBeDefined();
    });

    describe("errors", () => {
      let consoleErrorSpy: ReturnType<typeof spyOn>;

      beforeEach(() => {
        consoleErrorSpy = spyOn(console, "error").mockImplementation(() => {});
      });

      afterEach(() => {
        consoleErrorSpy.mockRestore();
      });

      test("returns an error for an issued payslip", async () => {
        await issue();

        const result = await store().delete({ pKey: payslipId });

        expect(result.status).toBe("error");
        expect(await read()).toBeDefined();
      });
    });
  });
});
