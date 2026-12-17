import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { assertNonNullish, type Nullable } from "@usenullish/nullish-common";
import { DbSchema, SalaryCertificateStatus } from "@usenullish/nullish-schema/db";
import { JobsSalaryCertificatesIssueService } from "@usenullish/nullish-engine/payroll";
import { ISSUE_SALARY_CERTIFICATES_MAX } from "@usenullish/nullish-schema/services";
import { envDbUrl } from "@usenullish/nullish-env";
import { type StartedJobs, startJobs } from "../../src/start";
import type { TriggeredJobs } from "../../src/jobs.triggered";
import {
  createEmployee,
  createOrganization,
  resetDb,
  seedUser,
  TEST_OTHER_USER_ID,
  TEST_USER_ID,
  waitFor,
} from "../_test-utils";

const employees = DbSchema.Payroll.Employees.EmployeesSchema;
const certificates = DbSchema.Payroll.SalaryCertificates.SalaryCertificatesSchema;

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("JobsSalaryCertificatesIssueService", () => {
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
    JobsSalaryCertificatesIssueService.create({
      db,
      userId: TEST_USER_ID,
      organizationId: id,
      jobs,
    });

  const draftCertificate = async ({
    socialInsuranceNumber,
    year = 2026,
  }: {
    socialInsuranceNumber: Nullable<string>;
    year?: number;
  }): Promise<{ id: string; employeeId: string }> => {
    const employeeId = await createEmployee({ db, organizationId });

    await db.update(employees).set({ socialInsuranceNumber }).where(eq(employees.id, employeeId));

    const [row] = await db
      .insert(certificates)
      .values({ organizationId, employeeId, year })
      .returning();
    assertNonNullish(row);
    return { id: row.id, employeeId };
  };

  const certificateStatus = async (id: string) => {
    const [certificate] = await db.select().from(certificates).where(eq(certificates.id, id));
    return certificate?.status;
  };

  describe("issue", () => {
    test("triggers the job issuing the certificates", async () => {
      const selected = [
        await draftCertificate({ socialInsuranceNumber: "756.1234.5678.97" }),
        await draftCertificate({ socialInsuranceNumber: "756.9876.5432.10" }),
      ];

      const result = await service().issue({
        year: 2026,
        employeeIds: selected.map(({ employeeId }) => employeeId),
      });

      expect(result.status).toBe("success");

      const statuses = await waitFor(
        () => Promise.all(selected.map(({ id }) => certificateStatus(id))),
        (current) => current.every((status) => status === SalaryCertificateStatus.ISSUED),
      );

      expect(statuses).toEqual([SalaryCertificateStatus.ISSUED, SalaryCertificateStatus.ISSUED]);
    }, 15000);

    test("issues only the certificates of the selected employees", async () => {
      const selected = await draftCertificate({ socialInsuranceNumber: "756.1234.5678.97" });
      const other = await draftCertificate({ socialInsuranceNumber: "756.9876.5432.10" });

      await service().issue({ year: 2026, employeeIds: [selected.employeeId] });

      await waitFor(
        () => certificateStatus(selected.id),
        (status) => status === SalaryCertificateStatus.ISSUED,
      );

      expect(await certificateStatus(other.id)).toBe(SalaryCertificateStatus.DRAFT);
    }, 15000);

    test("returns an error Result when a social insurance number is missing", async () => {
      const withNumber = await draftCertificate({ socialInsuranceNumber: "756.1234.5678.97" });
      const withoutNumber = await draftCertificate({ socialInsuranceNumber: null });

      const result = await service().issue({
        year: 2026,
        employeeIds: [withNumber.employeeId, withoutNumber.employeeId],
      });

      expect(result.status).toBe("error");
      if (result.status !== "error") return;
      expect(result.err instanceof Error && result.err.message).toBe(
        "One or more social insurance numbers are missing",
      );
      expect(await certificateStatus(withNumber.id)).toBe(SalaryCertificateStatus.DRAFT);
    });

    test("returns an error Result for the same employee twice", async () => {
      const certificate = await draftCertificate({ socialInsuranceNumber: "756.1234.5678.97" });

      const result = await service().issue({
        year: 2026,
        employeeIds: [certificate.employeeId, certificate.employeeId],
      });

      expect(result.status).toBe("error");
    });

    test(`returns an error Result for more than ${ISSUE_SALARY_CERTIFICATES_MAX} employees`, async () => {
      const result = await service().issue({
        year: 2026,
        employeeIds: Array.from({ length: ISSUE_SALARY_CERTIFICATES_MAX + 1 }, () =>
          crypto.randomUUID(),
        ),
      });

      expect(result.status).toBe("error");
    });

    test("returns an error Result for an organization of another user", async () => {
      const otherOrganizationId = await createOrganization({
        db,
        withAddress: false,
        userId: TEST_OTHER_USER_ID,
      });

      const result = await service({ id: otherOrganizationId }).issue({
        year: 2026,
        employeeIds: [crypto.randomUUID()],
      });

      expect(result.status).toBe("error");
    });
  });

  describe("jobState", () => {
    test("returns the state of the job of the organization", async () => {
      const certificate = await draftCertificate({ socialInsuranceNumber: "756.1234.5678.97" });

      const started = await service().issue({ year: 2026, employeeIds: [certificate.employeeId] });

      if (started.status === "error") {
        expect(true).toBeFalse();
        return;
      }

      const { jobId } = started.result;

      const state = await waitFor(
        () => service().jobState({ jobId }),
        (result) => result.status === "success" && result.result.status === "completed",
      );

      expect(state).toEqual({
        status: "success",
        result: { status: "completed", result: null },
      });
    }, 15000);

    test("returns a failed state when an employee has no draft certificate of the year", async () => {
      const certificate = await draftCertificate({
        socialInsuranceNumber: "756.1234.5678.97",
        year: 2025,
      });

      const started = await service().issue({ year: 2026, employeeIds: [certificate.employeeId] });

      if (started.status === "error") {
        expect(true).toBeFalse();
        return;
      }

      const { jobId } = started.result;

      const state = await waitFor(
        () => service().jobState({ jobId }),
        (result) => result.status === "success" && result.result.status === "failed",
      );

      expect(state).toMatchObject({ status: "success", result: { status: "failed" } });
      expect(await certificateStatus(certificate.id)).toBe(SalaryCertificateStatus.DRAFT);
    }, 15000);

    test("returns an error Result for a job of another organization", async () => {
      const certificate = await draftCertificate({ socialInsuranceNumber: "756.1234.5678.97" });

      const started = await service().issue({ year: 2026, employeeIds: [certificate.employeeId] });

      if (started.status === "error") {
        expect(true).toBeFalse();
        return;
      }

      const otherOrganizationId = await createOrganization({ db, withAddress: false });

      const result = await service({ id: otherOrganizationId }).jobState({
        jobId: started.result.jobId,
      });

      expect(result.status).toBe("error");
    });

    test("returns an error Result for a job that does not exist", async () => {
      const result = await service().jobState({ jobId: crypto.randomUUID() });

      expect(result.status).toBe("error");
    });
  });
});
