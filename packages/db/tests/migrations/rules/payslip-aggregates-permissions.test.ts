import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { envDbUrl } from "@usenullish/nullish-env";
import {
  causeMessage,
  createEmployee,
  createEmployment,
  createOrganization,
  createPayslip,
  payslipAggregates,
  payslipLines,
  resetDb,
  seedUsers,
  TEST_OTHER_USER_ID,
  TEST_USER_ID,
  wageTypeByCode,
} from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const asUser = <T>({
  userId,
  fn,
}: {
  userId: string;
  fn: (tx: Parameters<Parameters<typeof db.transaction>[0]>[0]) => Promise<T>;
}): Promise<T> =>
  db.transaction(async (tx) => {
    await tx.execute(sql`SET LOCAL ROLE authenticated_user`);
    await tx.execute(sql`SELECT auth.set_current_user_id(${userId})`);
    await tx.execute(sql`SELECT auth.set_current_caller('user')`);
    return await fn(tx);
  });

describe("payslip aggregates permissions", () => {
  let organizationId: string;
  let payslipId: string;
  let monthlySalaryId: string;

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);

    organizationId = await createOrganization(db);
    const employeeId = await createEmployee(db, organizationId);
    const employmentId = await createEmployment(db, organizationId, employeeId);
    ({ id: monthlySalaryId } = await wageTypeByCode(db, organizationId, "1000"));
    payslipId = await createPayslip(db, organizationId, employmentId);
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  test("lets a member read the aggregates of a payslip of their organization", async () => {
    const rows = await asUser({
      userId: TEST_USER_ID,
      fn: (tx) =>
        tx.select().from(payslipAggregates).where(eq(payslipAggregates.payslipId, payslipId)),
    });

    expect(rows).toHaveLength(1);
  });

  test("hides the aggregates from a user who is not a member", async () => {
    const rows = await asUser({
      userId: TEST_OTHER_USER_ID,
      fn: (tx) =>
        tx.select().from(payslipAggregates).where(eq(payslipAggregates.payslipId, payslipId)),
    });

    expect(rows).toHaveLength(0);
  });

  test("computes the aggregates when a member adds a line", async () => {
    const rows = await asUser({
      userId: TEST_USER_ID,
      fn: async (tx) => {
        await tx.insert(payslipLines).values({
          organizationId,
          payslipId,
          wageTypeId: monthlySalaryId,
          quantity: 1,
          unitPrice: 700000n,
        });
        return await tx
          .select()
          .from(payslipAggregates)
          .where(eq(payslipAggregates.payslipId, payslipId));
      },
    });

    expect(rows).toMatchObject([{ grossAmount: 700000n, toPayAmount: 700000n }]);
  });

  test("rejects a member inserting aggregates", async () => {
    const error = await asUser({
      userId: TEST_USER_ID,
      fn: (tx) => tx.insert(payslipAggregates).values({ organizationId, payslipId }),
    }).catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("permission denied");
  });

  test("rejects a member updating aggregates", async () => {
    const error = await asUser({
      userId: TEST_USER_ID,
      fn: (tx) =>
        tx
          .update(payslipAggregates)
          .set({ grossAmount: 1n })
          .where(eq(payslipAggregates.payslipId, payslipId)),
    }).catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("permission denied");
  });

  test("rejects a member deleting aggregates", async () => {
    const error = await asUser({
      userId: TEST_USER_ID,
      fn: (tx) => tx.delete(payslipAggregates).where(eq(payslipAggregates.payslipId, payslipId)),
    }).catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("permission denied");
  });
});
