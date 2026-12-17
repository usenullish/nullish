import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { eq, inArray } from "drizzle-orm";
import { assertNonNullish } from "@usenullish/nullish-common";
import { envDbUrl } from "@usenullish/nullish-env";
import { DbSchema, SalaryCertificateStatus } from "@usenullish/nullish-schema/db";
import {
  createEmployee,
  createEmployment,
  createOrganization,
  resetDb,
  seedUser,
  TEST_USER_ID,
} from "../../../_test-utils";
import { IssueSalaryCertificatesWorker } from "../../../../src/jobs/workers/issue-salary-certificates/worker";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const employees = DbSchema.Payroll.Employees.EmployeesSchema;
const certificates = DbSchema.Payroll.SalaryCertificates.SalaryCertificatesSchema;

interface DraftCertificate {
  id: string;
  employeeId: string;
}

describe("IssueSalaryCertificatesWorker", () => {
  let organizationId: string;

  beforeAll(async () => {
    await resetDb({ db });
    await seedUser({ db });
  });

  afterAll(async () => {
    await resetDb({ db });
    await client.close();
  });

  beforeEach(async () => {
    organizationId = await createOrganization({ db, withAddress: false });
  });

  const draftCertificate = async ({
    socialInsuranceNumber,
    employed = false,
    year = 2026,
  }: {
    socialInsuranceNumber: string;
    employed?: boolean;
    year?: number;
  }): Promise<DraftCertificate> => {
    const employeeId = await createEmployee({ db, organizationId });

    await db.update(employees).set({ socialInsuranceNumber }).where(eq(employees.id, employeeId));

    if (employed) {
      await createEmployment({ db, organizationId, employeeId });
    }

    const [row] = await db
      .insert(certificates)
      .values({ organizationId, employeeId, year })
      .returning();
    assertNonNullish(row);
    return { id: row.id, employeeId };
  };

  const statuses = async (selected: DraftCertificate[]) => {
    const ids = selected.map(({ id }) => id);
    const rows = await db
      .select({ id: certificates.id, status: certificates.status })
      .from(certificates)
      .where(inArray(certificates.id, ids));
    return ids.map((id) => rows.find((row) => row.id === id)?.status);
  };

  const issue = (selected: DraftCertificate[]) =>
    IssueSalaryCertificatesWorker.create({
      db,
      payload: {
        userId: TEST_USER_ID,
        organizationId,
        year: 2026,
        employeeIds: selected.map(({ employeeId }) => employeeId),
      },
    }).issue();

  test("issues every certificate", async () => {
    const selected = [
      await draftCertificate({ socialInsuranceNumber: "756.1234.5678.97" }),
      await draftCertificate({ socialInsuranceNumber: "756.9876.5432.10" }),
    ];

    const result = await issue(selected);

    expect(result.status).toBe("success");
    expect(await statuses(selected)).toEqual([
      SalaryCertificateStatus.ISSUED,
      SalaryCertificateStatus.ISSUED,
    ]);
  });

  test("issues none when one is refused", async () => {
    const selected = [
      await draftCertificate({ socialInsuranceNumber: "756.1234.5678.97" }),
      await draftCertificate({ socialInsuranceNumber: "756.9876.5432.10", employed: true }),
    ];

    const result = await issue(selected);

    expect(result.status).toBe("error");
    expect(await statuses(selected)).toEqual([
      SalaryCertificateStatus.DRAFT,
      SalaryCertificateStatus.DRAFT,
    ]);
  });

  test("issues none when one is already issued", async () => {
    const issued = await draftCertificate({ socialInsuranceNumber: "756.1234.5678.97" });
    const draft = await draftCertificate({ socialInsuranceNumber: "756.9876.5432.10" });

    await db
      .update(certificates)
      .set({ status: SalaryCertificateStatus.ISSUED })
      .where(eq(certificates.id, issued.id));

    const result = await issue([issued, draft]);

    expect(result.status).toBe("error");
    expect(await statuses([issued, draft])).toEqual([
      SalaryCertificateStatus.ISSUED,
      SalaryCertificateStatus.DRAFT,
    ]);
  });

  test("issues none when one is of another year", async () => {
    const previous = await draftCertificate({
      socialInsuranceNumber: "756.1234.5678.97",
      year: 2025,
    });
    const current = await draftCertificate({ socialInsuranceNumber: "756.9876.5432.10" });

    const result = await issue([previous, current]);

    expect(result.status).toBe("error");
    expect(await statuses([previous, current])).toEqual([
      SalaryCertificateStatus.DRAFT,
      SalaryCertificateStatus.DRAFT,
    ]);
  });
});
