import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { OpenAPIHono } from "@hono/zod-openapi";
import { and, eq } from "drizzle-orm";
import { type DbInstance, openDb } from "@usenullish/nullish-db";
import { createAuth } from "@usenullish/nullish-auth/server";
import { OpenInvoiceService } from "@usenullish/nullish-engine/billing";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import {
  CivilStatus,
  DbSchema,
  LegalSex,
  PayslipStatus,
  type PostgresDbInstance,
} from "@usenullish/nullish-schema/db";
import { assertNonNullish, nonNullish } from "@usenullish/nullish-common";
import type { ApiEnv } from "../../../src/api/types/api";
import { loadDbMiddleware } from "../../../src/api/middlewares/db";
import { loadAuthMiddleware } from "../../../src/api/middlewares/auth";
import { loadCallerMiddleware } from "../../../src/api/middlewares/caller";
import { BankMovementSummariesHandlers } from "../../../src/api/resources/_bank-relations+movement-summaries";
import {
  createBankRelation,
  createBankStatement,
  createClient,
  createDraftInvoice,
  createLine,
  createOrganization,
  insertEmployment,
  randomDedupeHash,
  resetDb,
  workingScheduleIdOf,
} from "../../../../engine/tests/_test-utils";
import { envAuthSecret, envAuthUrl } from "@usenullish/nullish-env";

const periods = DbSchema.Ledger.Periods.PeriodsSchema;
const invoices = DbSchema.Billing.Invoices.InvoicesSchema;
const movements = DbSchema.Banking.Movements.MovementsSchema;
const batches = DbSchema.Payroll.Batches.BatchesSchema;
const employees = DbSchema.Payroll.Employees.EmployeesSchema;
const employeeBankRelations = DbSchema.Payroll.BankRelations.EmployeeBankRelationsSchema;
const positions = DbSchema.Payroll.Employments.PositionsSchema;
const payslips = DbSchema.Payroll.Payslips.PayslipsSchema;
const lines = DbSchema.Payroll.Payslips.PayslipLinesSchema;
const wageTypes = DbSchema.Payroll.WageTypes.WageTypesSchema;

describe("bank relation movement summaries", () => {
  let instance: DbInstance;
  let db: PostgresDbInstance;
  let auth: ReturnType<typeof createAuth>;

  let userId: string;
  let cookie: string;
  let organizationId: string;
  let clientId: string;
  let bankRelationId: string;
  let statementId: string;

  const signUp = async ({ email }: { email: string }): Promise<{ id: string; cookie: string }> => {
    const { headers, response } = await auth.api.signUpEmail({
      body: { email, password: "password-1234", name: email },
      returnHeaders: true,
    });

    const [sessionCookie] = (headers.get("set-cookie") ?? "").split(";");
    assertNonNullish(sessionCookie);

    return { id: response.user.id, cookie: sessionCookie };
  };

  const request = async ({
    path,
    method = "GET",
    body,
    cookie: sessionCookie,
  }: {
    path: string;
    method?: "GET" | "POST";
    body?: unknown;
    cookie?: string;
  }): Promise<Response> => {
    const app = new OpenAPIHono<ApiEnv>();

    app.use("*", loadDbMiddleware({ db: instance }));
    app.use("*", loadAuthMiddleware({ db: instance, mail: null }));
    app.use("*", loadCallerMiddleware());

    const resource = BankMovementSummariesHandlers.create({ app });
    resource.useCustomMiddleware();
    resource.register();

    return await app.request(path, {
      method,
      headers: {
        ...(nonNullish(sessionCookie) && { Cookie: sessionCookie }),
        ...(nonNullish(body) && { "Content-Type": "application/json" }),
      },
      ...(nonNullish(body) && { body: JSON.stringify(body) }),
    });
  };

  const createMovement = async ({
    amount = 1000n,
    creditorReference = null,
    counterpartyIban = null,
  }: {
    amount?: bigint;
    creditorReference?: string | null;
    counterpartyIban?: string | null;
  }): Promise<string> => {
    const [row] = await db
      .insert(movements)
      .values({
        organizationId,
        bankRelationId,
        statementId,
        bankReference: crypto.randomUUID(),
        dedupeHash: randomDedupeHash(),
        bookedOn: new Date("2026-10-05"),
        amount,
        currency: "CHF",
        creditorReference,
        counterpartyIban,
      })
      .returning();
    assertNonNullish(row);
    return row.id;
  };

  const openInvoice = async (): Promise<{ id: string; paymentReference: string }> => {
    const id = await createDraftInvoice(db, { organizationId, clientId });
    await createLine(db, id, "Item line", { unitPrice: 1000n });

    const result = await OpenInvoiceService.create({ db, userId, invoiceId: id }).open();
    if (result.status !== "success") {
      throw new Error(`Failed to open invoice ${id} for test setup`);
    }

    const [row] = await db.select().from(invoices).where(eq(invoices.id, id));
    assertNonNullish(row?.paymentReference);

    return { id, paymentReference: row.paymentReference };
  };

  const createIssuedPayslip = async ({ iban }: { iban: string }): Promise<string> => {
    const march = { startOn: new Date("2026-03-01"), endOn: new Date("2026-03-31") };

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

    const [employeeBankRelation] = await db
      .insert(employeeBankRelations)
      .values({ organizationId, employeeId: employee.id, name: "Salary", iban })
      .returning();
    assertNonNullish(employeeBankRelation);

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
        bankRelationId: employeeBankRelation.id,
        ...march,
        currency: "CHF",
      })
      .returning();
    assertNonNullish(payslip);

    const [wageType] = await db
      .select({ id: wageTypes.id })
      .from(wageTypes)
      .where(and(eq(wageTypes.organizationId, organizationId), eq(wageTypes.code, "1000")));
    assertNonNullish(wageType);

    await db.insert(lines).values({
      organizationId,
      payslipId: payslip.id,
      wageTypeId: wageType.id,
      quantity: 1,
      unitPrice: 600000n,
    });

    await db
      .update(payslips)
      .set({ status: PayslipStatus.ISSUED })
      .where(eq(payslips.id, payslip.id));

    return payslip.id;
  };

  beforeAll(async () => {
    const opened = await openDb();

    if (opened.status === "error") {
      throw opened.err;
    }

    instance = opened.result;
    db = instance.connection;
    auth = createAuth({
      db,
      env: {
        signUp: true,
        emailAndPassword: { autoSignIn: true },
        baseURL: envAuthUrl(),
        secret: envAuthSecret(),
      },
    });

    await resetDb(db);

    const user = await signUp({ email: "bank-movement-summaries@test.local" });
    userId = user.id;
    cookie = user.cookie;

    organizationId = await createOrganization(db, userId);
    await db.insert(periods).values({
      organizationId,
      startOn: new Date("2026-01-01"),
      endOn: new Date("2026-12-31"),
    });
    clientId = await createClient(db, organizationId);
    bankRelationId = await createBankRelation(db, organizationId);
    statementId = await createBankStatement(db, { organizationId, bankRelationId });
  });

  afterAll(async () => {
    await resetDb(db);
    await instance.close();
  });

  const list = ({ cookie: sessionCookie }: { cookie?: string }) =>
    request({
      path: `/banking/relations/${bankRelationId}/movement-summaries?limit=100&offset=0&sort=createdAt&direction=asc&status=unreconciled`,
      cookie: sessionCookie,
    });

  test("answers 401 without a session", async () => {
    const response = await list({});

    expect(response.status).toBe(401);
  });

  test("lists a movement without a reference with no suggestion", async () => {
    const movementId = await createMovement({});

    const response = await list({ cookie });

    expect(response.status).toBe(200);
    const { data: bankMovementSummaries } =
      ApiSchema.BankMovementSummaries.GetBankMovementSummariesResponseSchema.parse(
        await response.json(),
      );
    expect(
      bankMovementSummaries.find(({ movement }) => movement.id === movementId)?.suggestion,
    ).toBeNull();
  });

  test("lists a movement with the open invoice its QR reference suggests", async () => {
    const { id: invoiceId, paymentReference } = await openInvoice();
    const movementId = await createMovement({ creditorReference: `000000${paymentReference}0` });

    const response = await list({ cookie });

    expect(response.status).toBe(200);
    const { data: bankMovementSummaries } =
      ApiSchema.BankMovementSummaries.GetBankMovementSummariesResponseSchema.parse(
        await response.json(),
      );
    expect(
      bankMovementSummaries.find(({ movement }) => movement.id === movementId)?.suggestion,
    ).toMatchObject({ type: "invoice", invoiceSummary: { invoice: { id: invoiceId } } });
  });

  test("lists a movement with the issued payslip its IBAN and amount suggest", async () => {
    const iban = "CH5604835012345678009";
    const payslipId = await createIssuedPayslip({ iban });
    const movementId = await createMovement({ amount: -600000n, counterpartyIban: iban });

    const response = await list({ cookie });

    expect(response.status).toBe(200);
    const { data: bankMovementSummaries } =
      ApiSchema.BankMovementSummaries.GetBankMovementSummariesResponseSchema.parse(
        await response.json(),
      );
    expect(
      bankMovementSummaries.find(({ movement }) => movement.id === movementId)?.suggestion,
    ).toMatchObject({
      type: "payslip",
      payslipSummary: { payslip: { id: payslipId }, aggregates: { toPayAmount: 600000n } },
    });
  });
});
