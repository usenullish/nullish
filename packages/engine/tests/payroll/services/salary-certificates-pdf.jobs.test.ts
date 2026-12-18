import { afterAll, beforeAll, beforeEach, describe, expect, mock, test } from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { assertNonNullish, type Nullable } from "@usenullish/nullish-common";
import { envDbUrl } from "@usenullish/nullish-env";
import { ContactType, DbSchema, DefaultTemplateLanguage } from "@usenullish/nullish-schema/db";
import { PdfSalaryCertificatesOutput, TriggeredJobKey } from "@usenullish/nullish-schema/jobs";
import { JobsSalaryCertificatesPdfService } from "../../../src/payroll/services/salary-certificates-pdf.jobs";
import { EngineError } from "../../../src/errors";
import {
  createOrganization,
  resetDb,
  seedUsers,
  TEST_MISSING_ID,
  TEST_OTHER_USER_ID,
  TEST_USER_ID,
} from "../../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const JOB_ID = "33333333-3333-4333-8333-333333333333";
const EMPLOYEE_ID = "44444444-4444-4444-8444-444444444444";

describe("payroll/services/salary-certificates-pdf.jobs", () => {
  let orgId: string;
  let otherOrgId: string;

  const trigger = mock();
  const getPayload = mock();
  const getState = mock();

  const createContact = async ({
    organizationId = orgId,
    phone = "+41440000000",
  }: { organizationId?: string; phone?: Nullable<string> } = {}): Promise<string> => {
    const [contact] = await db
      .insert(DbSchema.Core.Contacts.OrganizationContactsSchema)
      .values({ organizationId, type: ContactType.PAYROLL, lastName: "Meier", phone })
      .returning();
    assertNonNullish(contact);
    return contact.id;
  };

  const service = ({ userId = TEST_USER_ID }: { userId?: string } = {}) =>
    JobsSalaryCertificatesPdfService.create({
      db,
      userId,
      organizationId: orgId,
      jobs: { trigger, getPayload, getState },
    });

  const args = ({
    contactId,
    employeeIds = [EMPLOYEE_ID],
  }: {
    contactId: string;
    employeeIds?: string[];
  }) => ({
    year: 2026,
    employeeIds,
    contactId,
    language: DefaultTemplateLanguage.DE,
    output: PdfSalaryCertificatesOutput.Joined,
  });

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);

    orgId = await createOrganization(db, TEST_USER_ID);
    otherOrgId = await createOrganization(db, TEST_OTHER_USER_ID);
  });

  beforeEach(() => {
    trigger.mockReset().mockResolvedValue({ jobId: JOB_ID });
    getPayload.mockReset().mockResolvedValue({ organizationId: orgId });
    getState.mockReset().mockResolvedValue({ status: "active" });
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  describe("generatePdf", () => {
    test("triggers the job with the contact", async () => {
      const contactId = await createContact();

      const result = await service().generatePdf(args({ contactId }));

      expect(result).toEqual({ status: "success", result: { jobId: JOB_ID } });
      expect(trigger).toHaveBeenCalledTimes(1);
      expect(trigger).toHaveBeenCalledWith({
        key: TriggeredJobKey.PdfSalaryCertificates,
        payload: { organizationId: orgId, userId: TEST_USER_ID, ...args({ contactId }) },
      });
    });

    test("refuses a contact without a phone number", async () => {
      const contactId = await createContact({ phone: null });

      const result = await service().generatePdf(args({ contactId }));

      if (result.status === "success") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.err).toBeInstanceOf(EngineError);
      expect((result.err as EngineError).message).toBe("The contact has no phone number");
      expect(trigger).not.toHaveBeenCalled();
    });

    test("refuses an unknown contact", async () => {
      const result = await service().generatePdf(args({ contactId: TEST_MISSING_ID }));

      expect(result.status).toBe("error");
      expect(trigger).not.toHaveBeenCalled();
    });

    test("refuses a contact of another organization", async () => {
      const contactId = await createContact({ organizationId: otherOrgId });

      const result = await service().generatePdf(args({ contactId }));

      expect(result.status).toBe("error");
      expect(trigger).not.toHaveBeenCalled();
    });

    test("refuses the same employee twice", async () => {
      const contactId = await createContact();

      const result = await service().generatePdf(
        args({ contactId, employeeIds: [EMPLOYEE_ID, EMPLOYEE_ID] }),
      );

      expect(result.status).toBe("error");
      expect(trigger).not.toHaveBeenCalled();
    });

    test("refuses a user who is not a member of the organization", async () => {
      const contactId = await createContact();

      const result = await service({ userId: TEST_OTHER_USER_ID }).generatePdf(args({ contactId }));

      expect(result.status).toBe("error");
      expect(trigger).not.toHaveBeenCalled();
    });
  });

  describe("jobState", () => {
    test("returns the state of a job of the organization", async () => {
      const result = await service().jobState({ jobId: JOB_ID });

      expect(result).toEqual({ status: "success", result: { status: "active" } });
      expect(getState).toHaveBeenCalledWith({
        key: TriggeredJobKey.PdfSalaryCertificates,
        jobId: JOB_ID,
      });
    });

    test("refuses a job of another organization", async () => {
      getPayload.mockResolvedValue({ organizationId: otherOrgId });

      const result = await service().jobState({ jobId: JOB_ID });

      expect(result.status).toBe("error");
      expect(getState).not.toHaveBeenCalled();
    });

    test("refuses a user who is not a member of the organization", async () => {
      const result = await service({ userId: TEST_OTHER_USER_ID }).jobState({ jobId: JOB_ID });

      expect(result.status).toBe("error");
      expect(getState).not.toHaveBeenCalled();
    });
  });
});
