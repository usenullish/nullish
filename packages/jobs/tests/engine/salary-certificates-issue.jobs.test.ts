import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { assertNonNullish } from "@usenullish/nullish-common";
import { DbSchema, SalaryCertificateStatus } from "@usenullish/nullish-schema/db";
import { EngineError } from "@usenullish/nullish-engine";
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
    organization = organizationId,
    year = 2026,
  }: {
    socialInsuranceNumber: string;
    organization?: string;
    year?: number;
  }) => {
    const employeeId = await createEmployee({ db, organizationId: organization });

    await db.update(employees).set({ socialInsuranceNumber }).where(eq(employees.id, employeeId));

    const [row] = await db
      .insert(certificates)
      .values({ organizationId: organization, employeeId, year })
      .returning();
    assertNonNullish(row);
    return row.id;
  };

  const certificateStatus = async (id: string) => {
    const [certificate] = await db.select().from(certificates).where(eq(certificates.id, id));
    return certificate?.status;
  };

  const expectEngineError = (
    result: Awaited<ReturnType<JobsSalaryCertificatesIssueService["issue"]>>,
  ) => {
    if (result.status === "success") {
      expect(true).toBeFalse();
      return;
    }

    expect(result.err).toBeInstanceOf(EngineError);
  };

  describe("issue", () => {
    test("triggers the job issuing the certificates", async () => {
      const selected = [
        await draftCertificate({ socialInsuranceNumber: "756.1234.5678.97" }),
        await draftCertificate({ socialInsuranceNumber: "756.9876.5432.10" }),
      ];

      const result = await service().issue({ year: 2026, salaryCertificateIds: selected });

      expect(result.status).toBe("success");

      await waitFor(
        () => Promise.all(selected.map(certificateStatus)),
        (statuses) => statuses.every((status) => status === SalaryCertificateStatus.ISSUED),
      );

      expect(await Promise.all(selected.map(certificateStatus))).toEqual([
        SalaryCertificateStatus.ISSUED,
        SalaryCertificateStatus.ISSUED,
      ]);
    }, 15000);

    test("issues only the selected certificates", async () => {
      const selected = await draftCertificate({ socialInsuranceNumber: "756.1234.5678.97" });
      const other = await draftCertificate({ socialInsuranceNumber: "756.9876.5432.10" });

      await service().issue({ year: 2026, salaryCertificateIds: [selected] });

      await waitFor(
        () => certificateStatus(selected),
        (status) => status === SalaryCertificateStatus.ISSUED,
      );

      expect(await certificateStatus(other)).toBe(SalaryCertificateStatus.DRAFT);
    }, 15000);

    test("returns an EngineError for a certificate of another organization", async () => {
      const otherOrganizationId = await createOrganization({ db, withAddress: false });

      const result = await service().issue({
        year: 2026,
        salaryCertificateIds: [
          await draftCertificate({
            socialInsuranceNumber: "756.1234.5678.97",
            organization: otherOrganizationId,
          }),
        ],
      });

      expectEngineError(result);
    });

    test("returns an EngineError for a certificate of another year", async () => {
      const result = await service().issue({
        year: 2026,
        salaryCertificateIds: [
          await draftCertificate({ socialInsuranceNumber: "756.1234.5678.97", year: 2025 }),
        ],
      });

      expectEngineError(result);
    });

    test("returns an EngineError for a certificate that does not exist", async () => {
      const result = await service().issue({
        year: 2026,
        salaryCertificateIds: [crypto.randomUUID()],
      });

      expectEngineError(result);
    });

    test("returns an EngineError for an issued certificate", async () => {
      const issued = await draftCertificate({ socialInsuranceNumber: "756.1234.5678.97" });
      const draft = await draftCertificate({ socialInsuranceNumber: "756.9876.5432.10" });

      await db
        .update(certificates)
        .set({ status: SalaryCertificateStatus.ISSUED })
        .where(eq(certificates.id, issued));

      const result = await service().issue({ year: 2026, salaryCertificateIds: [issued, draft] });

      expectEngineError(result);
    });

    test("returns an error Result for the same certificate twice", async () => {
      const certificate = await draftCertificate({ socialInsuranceNumber: "756.1234.5678.97" });

      const result = await service().issue({
        year: 2026,
        salaryCertificateIds: [certificate, certificate],
      });

      expect(result.status).toBe("error");
    });

    test(`returns an error Result for more than ${ISSUE_SALARY_CERTIFICATES_MAX} certificates`, async () => {
      const result = await service().issue({
        year: 2026,
        salaryCertificateIds: Array.from({ length: ISSUE_SALARY_CERTIFICATES_MAX + 1 }, () =>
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
        salaryCertificateIds: [crypto.randomUUID()],
      });

      expect(result.status).toBe("error");
    });
  });

  describe("jobState", () => {
    test("returns the state of the job of the organization", async () => {
      const certificate = await draftCertificate({ socialInsuranceNumber: "756.1234.5678.97" });

      const started = await service().issue({ year: 2026, salaryCertificateIds: [certificate] });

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

    test("returns an error Result for a job of another organization", async () => {
      const certificate = await draftCertificate({ socialInsuranceNumber: "756.1234.5678.97" });

      const started = await service().issue({ year: 2026, salaryCertificateIds: [certificate] });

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
