import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { eq, type SQL, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { envDbUrl } from "@usenullish/nullish-env";
import { assertNonNullish } from "@usenullish/nullish-common";
import { DbView, ExemptionWaiverType, LegalSex } from "@usenullish/nullish-schema/db";
import {
  causeMessage,
  createEmployment,
  createOrganization,
  createPayslip,
  employeeValues,
  employees,
  employments,
  exemptionWaivers,
  resetDb,
  seedUsers,
  TEST_OTHER_USER_ID,
  TEST_USER_ID,
} from "./_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const statutoryScope = DbView.Payroll.PayslipStatutoryScope.PayslipStatutoryScopeView;

const february = { startOn: new Date("2026-02-01"), endOn: new Date("2026-02-28") };

const listAs = ({ userId, where }: { userId: string; where: SQL }) =>
  db.transaction(async (tx) => {
    await tx.execute(sql`SET LOCAL ROLE authenticated_user`);
    await tx.execute(sql`SELECT auth.set_current_user_id(${userId})`);
    return tx.select().from(statutoryScope).where(where);
  });

describe("payroll.payslip_statutory_scope", () => {
  let organizationId: string;

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);
    organizationId = await createOrganization(db);
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  const hire = async ({ bornOn }: { bornOn: string }) => {
    const [row] = await db
      .insert(employees)
      .values({
        ...employeeValues(organizationId),
        legalSex: LegalSex.MALE,
        bornOn: new Date(bornOn),
      })
      .returning();
    assertNonNullish(row);
    return await createEmployment(db, organizationId, row.id);
  };

  const owedOn = async ({ payslipId }: { payslipId: string }) => {
    const [row] = await listAs({
      userId: TEST_USER_ID,
      where: eq(statutoryScope.payslipId, payslipId),
    });
    return row;
  };

  const owed = async ({
    bornOn,
    dates,
  }: {
    bornOn: string;
    dates?: { startOn: Date; endOn: Date };
  }) => {
    const employmentId = await hire({ bornOn });
    const payslipId = await createPayslip(db, organizationId, employmentId, dates);
    return await owedOn({ payslipId });
  };

  test("returns the payslip and its organization", async () => {
    const employmentId = await hire({ bornOn: "1990-05-15" });
    const payslipId = await createPayslip(db, organizationId, employmentId);

    expect(await owedOn({ payslipId })).toEqual({
      payslipId,
      organizationId,
      paysSocialSecurity: true,
      paysUnemploymentInsurance: true,
      hasRetireeExemption: false,
      hasSmallSalaryExemption: true,
    });
  });

  describe("from 17", () => {
    test("owes nothing before the 1st of January after the employee turns 17", async () => {
      expect(await owed({ bornOn: "2009-01-01" })).toMatchObject({
        paysSocialSecurity: false,
        paysUnemploymentInsurance: false,
        hasRetireeExemption: false,
        hasSmallSalaryExemption: false,
      });
    });

    test("owes the AHV/IV/EO and the ALV of an employee who turned 17 on the last day of last year", async () => {
      expect(await owed({ bornOn: "2008-12-31" })).toMatchObject({
        paysSocialSecurity: true,
        paysUnemploymentInsurance: true,
      });
    });
  });

  describe("exempt employment", () => {
    test("owes nothing for an employment exempt from the statutory contributions", async () => {
      const employmentId = await hire({ bornOn: "1990-05-15" });
      await db
        .update(employments)
        .set({ statutoryContributionsExempt: true })
        .where(eq(employments.id, employmentId));
      const payslipId = await createPayslip(db, organizationId, employmentId);

      expect(await owedOn({ payslipId })).toMatchObject({
        paysSocialSecurity: false,
        paysUnemploymentInsurance: false,
        hasRetireeExemption: false,
        hasSmallSalaryExemption: false,
      });
    });
  });

  describe("retirement", () => {
    test("owes the ALV and gives no allowance in the month the employee retires", async () => {
      expect(await owed({ bornOn: "1961-01-10" })).toMatchObject({
        paysSocialSecurity: true,
        paysUnemploymentInsurance: true,
        hasRetireeExemption: false,
      });
    });

    test("owes no ALV and gives the allowance from the month after the employee retires", async () => {
      expect(await owed({ bornOn: "1961-01-10", dates: february })).toMatchObject({
        paysSocialSecurity: true,
        paysUnemploymentInsurance: false,
        hasRetireeExemption: true,
      });
    });

    const owedWithWaiver = async ({ startYear }: { startYear: number }) => {
      const employmentId = await hire({ bornOn: "1961-01-10" });
      await db.insert(exemptionWaivers).values({
        organizationId,
        employmentId,
        type: ExemptionWaiverType.RETIREE,
        startYear,
      });
      const payslipId = await createPayslip(db, organizationId, employmentId, february);
      return await owedOn({ payslipId });
    };

    test("gives no small salary exemption with the retiree exemption", async () => {
      expect(await owed({ bornOn: "1961-01-10", dates: february })).toMatchObject({
        hasRetireeExemption: true,
        hasSmallSalaryExemption: false,
      });
    });

    test("gives the small salary exemption when a retiree waiver covers the year", async () => {
      expect(await owedWithWaiver({ startYear: 2026 })).toMatchObject({
        hasRetireeExemption: false,
        hasSmallSalaryExemption: true,
      });
    });

    test("gives no allowance when a retiree waiver covers the year", async () => {
      expect(await owedWithWaiver({ startYear: 2026 })).toMatchObject({
        paysSocialSecurity: true,
        paysUnemploymentInsurance: false,
        hasRetireeExemption: false,
      });
    });

    test("gives the allowance when the retiree waiver starts the year after", async () => {
      expect(await owedWithWaiver({ startYear: 2027 })).toMatchObject({
        hasRetireeExemption: true,
      });
    });
  });

  describe("small salary", () => {
    const owedWithWaiver = async ({ startYear }: { startYear: number }) => {
      const employmentId = await hire({ bornOn: "1990-05-15" });
      await db.insert(exemptionWaivers).values({
        organizationId,
        employmentId,
        type: ExemptionWaiverType.SMALL_SALARY,
        startYear,
      });
      const payslipId = await createPayslip(db, organizationId, employmentId);
      return await owedOn({ payslipId });
    };

    test("gives no small salary exemption when a small salary waiver covers the year", async () => {
      expect(await owedWithWaiver({ startYear: 2026 })).toMatchObject({
        paysSocialSecurity: true,
        paysUnemploymentInsurance: true,
        hasSmallSalaryExemption: false,
      });
    });

    test("gives the small salary exemption when the small salary waiver starts the year after", async () => {
      expect(await owedWithWaiver({ startYear: 2027 })).toMatchObject({
        hasSmallSalaryExemption: true,
      });
    });
  });

  describe("access", () => {
    test("returns nothing to a user outside the organization", async () => {
      await owed({ bornOn: "1990-01-01" });

      const rows = await listAs({
        userId: TEST_OTHER_USER_ID,
        where: eq(statutoryScope.organizationId, organizationId),
      });

      expect(rows).toEqual([]);
    });

    test("returns nothing without a current user", async () => {
      await owed({ bornOn: "1990-01-01" });

      const rows = await db.transaction(async (tx) => {
        await tx.execute(sql`SET LOCAL ROLE authenticated_user`);
        return tx.select().from(statutoryScope);
      });

      expect(rows).toEqual([]);
    });

    test("rejects writes", async () => {
      const error = await db
        .transaction(async (tx) => {
          await tx.execute(sql`SET LOCAL ROLE authenticated_user`);
          await tx.execute(sql`SELECT auth.set_current_user_id(${TEST_USER_ID})`);
          return tx.execute(
            sql`UPDATE payroll.payslip_statutory_scope SET pays_social_security = false`,
          );
        })
        .catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("cannot update view");
    });
  });
});
