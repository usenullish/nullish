import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { BatchStatus, DbSchema } from "@usenullish/nullish-schema/db";
import { EngineError } from "@usenullish/nullish-engine";
import { CreateBatchService } from "@usenullish/nullish-engine/payroll";
import { envDbUrl } from "@usenullish/nullish-env";
import { type StartedJobs, startJobs } from "../../src/start";
import type { TriggeredJobs } from "../../src/jobs.triggered";
import {
  createEmployee,
  createEmployment,
  createOrganization,
  createWage,
  resetDb,
  seedUser,
  TEST_OTHER_USER_ID,
  TEST_USER_ID,
  waitFor,
  wageTypeIdByCode,
} from "../_test-utils";

const batches = DbSchema.Payroll.Batches.BatchesSchema;
const payslips = DbSchema.Payroll.Payslips.PayslipsSchema;

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const march = { startOn: new Date("2026-03-01"), endOn: new Date("2026-03-31") };

describe("CreateBatchService", () => {
  let jobs: TriggeredJobs;
  let closeJobs: StartedJobs["close"];
  let organizationId: string;

  beforeAll(async () => {
    await resetDb({ db });
    await seedUser({ db });
    await seedUser({ db, userId: TEST_OTHER_USER_ID });

    const started = await startJobs();

    if (started.status === "error") {
      throw started.err;
    }

    jobs = started.result.triggered;
    closeJobs = started.result.close;
  });

  afterAll(async () => {
    await closeJobs();
    await resetDb({ db });
    await client.close();
  });

  beforeEach(async () => {
    organizationId = await createOrganization({ db, withAddress: false });
  });

  const service = ({ id = organizationId }: { id?: string } = {}) =>
    CreateBatchService.create({ db, userId: TEST_USER_ID, organizationId: id, jobs });

  const hireWithSalary = async ({ currency = "CHF" }: { currency?: string } = {}) => {
    const employeeId = await createEmployee({ db, organizationId });
    const { employmentId } = await createEmployment({ db, organizationId, employeeId });
    await createWage({
      db,
      organizationId,
      employmentId,
      wageTypeId: await wageTypeIdByCode({ db, organizationId, code: "1000" }),
      currency,
    });
    return employmentId;
  };

  const batchesOfOrganization = () =>
    db.select().from(batches).where(eq(batches.organizationId, organizationId));

  const payslipsOfBatch = (batchId: string) =>
    db.select().from(payslips).where(eq(payslips.batchId, batchId));

  test("creates an open batch", async () => {
    const result = await service().create({ values: march, exchangeRates: [] });

    if (result.status === "error") {
      expect(true).toBeFalse();
      return;
    }

    expect(result.result.batch).toMatchObject({
      organizationId,
      status: BatchStatus.OPEN,
      ...march,
    });
    expect(await batchesOfOrganization()).toHaveLength(1);
  });

  test("triggers the job drafting the payslips of the batch", async () => {
    await hireWithSalary();
    await hireWithSalary();

    const result = await service().create({ values: march, exchangeRates: [] });

    if (result.status === "error") {
      expect(true).toBeFalse();
      return;
    }

    const rows = await waitFor(
      () => payslipsOfBatch(result.result.batch.id),
      (current) => current.length === 2,
    );

    expect(rows).toHaveLength(2);
  }, 15000);

  test("drafts the payslips in a foreign currency at the given rate", async () => {
    await hireWithSalary({ currency: "EUR" });

    const result = await service().create({
      values: march,
      exchangeRates: [{ currency: "EUR", exchangeRate: 0.93 }],
    });

    if (result.status === "error") {
      expect(true).toBeFalse();
      return;
    }

    const [payslip] = await waitFor(
      () => payslipsOfBatch(result.result.batch.id),
      (current) => current.length === 1,
    );

    expect(payslip?.currency).toBe("EUR");
    expect(payslip?.exchangeRate).toBe(0.93);
  }, 15000);

  test("returns an EngineError without a rate for a foreign currency of the wages", async () => {
    await hireWithSalary({ currency: "EUR" });

    const result = await service().create({ values: march, exchangeRates: [] });

    if (result.status === "success") {
      expect(true).toBeFalse();
      return;
    }

    expect(result.err).toBeInstanceOf(EngineError);
    expect(await batchesOfOrganization()).toHaveLength(0);
  });

  test("requires no rate for wages in the base currency", async () => {
    await hireWithSalary();

    const result = await service().create({ values: march, exchangeRates: [] });

    expect(result.status).toBe("success");
  });

  test("returns an error Result for dates that are not a calendar month", async () => {
    const result = await service().create({
      values: { startOn: new Date("2026-03-15"), endOn: new Date("2026-04-14") },
      exchangeRates: [],
    });

    expect(result.status).toBe("error");
    expect(await batchesOfOrganization()).toHaveLength(0);
  });

  test("returns an error Result for an organization of another user", async () => {
    const otherOrganizationId = await createOrganization({
      db,
      withAddress: false,
      userId: TEST_OTHER_USER_ID,
    });

    const result = await service({ id: otherOrganizationId }).create({
      values: march,
      exchangeRates: [],
    });

    expect(result.status).toBe("error");
  });
});
