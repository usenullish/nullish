import { beforeEach, describe, expect, test } from "bun:test";
import { assertNonNullish, type Nullable } from "@usenullish/nullish-common";
import { ApiSchema, CommonSchema, ErrorCode } from "@usenullish/nullish-schema/server";
import { PDF_SALARY_CERTIFICATES_MAX } from "@usenullish/nullish-schema/services";
import { ContactType, DbSchema, DefaultTemplateLanguage } from "@usenullish/nullish-schema/db";
import { PdfSalaryCertificatesOutput } from "@usenullish/nullish-schema/jobs";
import { RATE_LIMITS } from "../../../src/api/middlewares/rate-limit";
import { SalaryCertificatesPdfGenerateHandlers } from "../../../src/api/resources/_organizations+payroll+salary-certificates+pdf+generate";
import { ResourceTest, type TestUser } from "./_test-utils";
import { TEST_JOB_ID, TestJobs, TestStorage } from "./_test-workers";

const contacts = DbSchema.Core.Contacts.OrganizationContactsSchema;

const EMPLOYEE_ID = "44444444-4444-4444-8444-444444444444";

describe("organization salary certificates PDF generate", () => {
  const jobs = new TestJobs();

  const context = ResourceTest.init({
    resource: SalaryCertificatesPdfGenerateHandlers,
    workers: { jobs, storage: new TestStorage() },
  });

  const seed = async ({
    phone = "+41440000000",
  }: { phone?: Nullable<string> } = {}): Promise<string> => {
    const [contact] = await context.db
      .insert(contacts)
      .values({
        organizationId: context.organizationId,
        type: ContactType.PAYROLL,
        lastName: "Meier",
        phone,
      })
      .returning();
    assertNonNullish(contact);
    return contact.id;
  };

  const body = ({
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

  const generate = ({
    organizationId = context.organizationId,
    contactId,
    employeeIds,
    user,
    app,
  }: {
    organizationId?: string;
    contactId: string;
    employeeIds?: string[];
    user?: TestUser;
    app?: ReturnType<typeof context.createApp>;
  }): Promise<Response> =>
    context.request({
      path: `/organizations/${organizationId}/payroll/salary-certificates/pdf/generate`,
      method: "POST",
      body: body({ contactId, employeeIds }),
      user,
      app,
    });

  beforeEach(() => {
    jobs.reset();
  });

  test("answers 401 without a session", async () => {
    const response = await generate({ contactId: await seed() });

    expect(response.status).toBe(401);
    expect(jobs.triggered).toEqual([]);
  });

  test("queues the generation for the caller", async () => {
    const contactId = await seed();

    const response = await generate({ contactId, user: context.owner });

    expect(response.status).toBe(200);
    expect(
      ApiSchema.SalaryCertificatesPdf.PdfSalaryCertificatesResponseSchema.parse(
        await response.json(),
      ),
    ).toEqual({ status: "queued", jobId: TEST_JOB_ID });
    expect(jobs.triggered).toEqual([
      {
        organizationId: context.organizationId,
        userId: context.owner.id,
        ...body({ contactId }),
      },
    ]);
  });

  test("answers 422 with the reason for a contact without a phone number", async () => {
    const response = await generate({
      contactId: await seed({ phone: null }),
      user: context.owner,
    });

    expect(response.status).toBe(422);

    const { code, error } = CommonSchema.Error.ErrorSchema.parse(await response.json());

    expect(code).toBe(ErrorCode.REJECTED);
    expect(error).toBe("The contact has no phone number");
    expect(context.consoleError).toHaveBeenCalled();
    expect(jobs.triggered).toEqual([]);
  });

  test.each([
    ["without employee", []],
    ["for the same employee twice", [EMPLOYEE_ID, EMPLOYEE_ID]],
    [
      `for more than ${PDF_SALARY_CERTIFICATES_MAX} employees`,
      Array.from({ length: PDF_SALARY_CERTIFICATES_MAX + 1 }, () => crypto.randomUUID()),
    ],
  ])("answers 400 %s", async (_name, employeeIds) => {
    const response = await generate({ contactId: await seed(), employeeIds, user: context.owner });

    expect(response.status).toBe(400);
    expect(jobs.triggered).toEqual([]);
  });

  test("queues nothing for a user outside the organization", async () => {
    const response = await generate({ contactId: await seed(), user: context.outsider });

    expect(response.status).toBe(500);
    expect(context.consoleError).toHaveBeenCalled();
    expect(jobs.triggered).toEqual([]);
  });

  test("answers 400 for an invalid organization id", async () => {
    const response = await generate({
      organizationId: "not-a-uuid",
      contactId: await seed(),
      user: context.owner,
    });

    expect(response.status).toBe(400);
    expect(jobs.triggered).toEqual([]);
  });

  test("limits the generations", async () => {
    const contactId = await seed();
    const app = context.createApp();
    const statuses: number[] = [];

    for (const _ of Array.from({ length: RATE_LIMITS.pdfGenerate + 1 })) {
      const response = await generate({ contactId, user: context.owner, app });

      statuses.push(response.status);
    }

    expect(statuses.slice(0, RATE_LIMITS.pdfGenerate).every((status) => status === 200)).toBeTrue();
    expect(statuses.at(-1)).toBe(429);
  });
});
