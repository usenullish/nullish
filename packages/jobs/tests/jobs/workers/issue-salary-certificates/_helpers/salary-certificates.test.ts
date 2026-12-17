import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { eq } from "drizzle-orm";
import { assertNonNullish } from "@usenullish/nullish-common";
import { envDbUrl } from "@usenullish/nullish-env";
import { DbSchema, SalaryCertificateStatus } from "@usenullish/nullish-schema/db";
import {
  createEmployee,
  createEmployment,
  createOrganization,
  resetDb,
  seedUser,
} from "../../../../_test-utils";
import { issueSalaryCertificates } from "../../../../../src/jobs/workers/issue-salary-certificates/_helpers/salary-certificates";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const employees = DbSchema.Payroll.Employees.EmployeesSchema;
const certificates = DbSchema.Payroll.SalaryCertificates.SalaryCertificatesSchema;

interface DraftCertificate {
  id: string;
  employeeId: string;
}

describe("salary certificates helpers", () => {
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
    organization = organizationId,
    employed = false,
    year = 2026,
  }: {
    socialInsuranceNumber: string;
    organization?: string;
    employed?: boolean;
    year?: number;
  }): Promise<DraftCertificate> => {
    const employeeId = await createEmployee({ db, organizationId: organization });

    await db.update(employees).set({ socialInsuranceNumber }).where(eq(employees.id, employeeId));

    if (employed) {
      await createEmployment({ db, organizationId: organization, employeeId });
    }

    const [row] = await db
      .insert(certificates)
      .values({ organizationId: organization, employeeId, year })
      .returning();
    assertNonNullish(row);
    return { id: row.id, employeeId };
  };

  const issue = (selected: DraftCertificate[]) =>
    db.transaction((tx) =>
      issueSalaryCertificates({
        tx,
        organizationId,
        year: 2026,
        employeeIds: selected.map(({ employeeId }) => employeeId),
      }),
    );

  describe("issueSalaryCertificates", () => {
    test("issues the certificates and bumps their version", async () => {
      const first = await draftCertificate({ socialInsuranceNumber: "756.1234.5678.97" });
      const second = await draftCertificate({ socialInsuranceNumber: "756.9876.5432.10" });

      const issued = await issue([first, second]);

      expect(
        issued
          .map(({ id, status, version }) => ({ id, status, version }))
          .toSorted((a, b) => a.id.localeCompare(b.id)),
      ).toEqual(
        [first, second]
          .map(({ id }) => ({ id, status: SalaryCertificateStatus.ISSUED, version: 2 }))
          .toSorted((a, b) => a.id.localeCompare(b.id)),
      );
    });

    test("ignores the issued certificates", async () => {
      const issued = await draftCertificate({ socialInsuranceNumber: "756.1234.5678.97" });
      const draft = await draftCertificate({ socialInsuranceNumber: "756.9876.5432.10" });

      await db
        .update(certificates)
        .set({ status: SalaryCertificateStatus.ISSUED })
        .where(eq(certificates.id, issued.id));

      expect((await issue([issued, draft])).map(({ id }) => id)).toEqual([draft.id]);
    });

    test("ignores the certificates of another year", async () => {
      const previous = await draftCertificate({
        socialInsuranceNumber: "756.1234.5678.97",
        year: 2025,
      });

      expect(await issue([previous])).toEqual([]);
    });

    test("ignores the certificates of another organization", async () => {
      const other = await draftCertificate({
        socialInsuranceNumber: "756.1234.5678.97",
        organization: await createOrganization({ db, withAddress: false }),
      });

      expect(await issue([other])).toEqual([]);
    });

    test("throws when the database refuses one", async () => {
      const valid = await draftCertificate({ socialInsuranceNumber: "756.1234.5678.97" });
      const refused = await draftCertificate({
        socialInsuranceNumber: "756.9876.5432.10",
        employed: true,
      });

      await expect(issue([valid, refused])).rejects.toThrow();
    });
  });
});
