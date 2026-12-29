import { afterAll, beforeAll, describe, expect, spyOn, test } from "bun:test";
import { OpenAPIHono } from "@hono/zod-openapi";
import { and, eq } from "drizzle-orm";
import { type DbInstance, openDb } from "@usenullish/nullish-db";
import { createAuth } from "@usenullish/nullish-auth/server";
import { OpenInvoiceService } from "@usenullish/nullish-engine/billing";
import {
  ApiSchema,
  CommonSchema,
  ErrorCode,
  STREAM_ID_HEADER,
} from "@usenullish/nullish-schema/server";
import {
  AccountType,
  BankMovementStatus,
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
import { BankMovementsReconcileHandlers } from "../../../src/api/resources/_bank-movements+reconcile";
import {
  createBankRelation,
  createBankStatement,
  createClient,
  createDraftInvoice,
  createLine,
  createOrganization,
  insertEmployment,
  leafAccountId,
  randomDedupeHash,
  resetDb,
  workingScheduleIdOf,
} from "../../../../engine/tests/_test-utils";
import { envAuthSecret, envAuthUrl } from "@usenullish/nullish-env";
import { testStreamId } from "./_test-utils";

const periods = DbSchema.Ledger.Periods.PeriodsSchema;
const invoices = DbSchema.Billing.Invoices.InvoicesSchema;
const movements = DbSchema.Banking.Movements.MovementsSchema;
const batches = DbSchema.Payroll.Batches.BatchesSchema;
const employees = DbSchema.Payroll.Employees.EmployeesSchema;
const positions = DbSchema.Payroll.Employments.PositionsSchema;
const payslips = DbSchema.Payroll.Payslips.PayslipsSchema;
const lines = DbSchema.Payroll.Payslips.PayslipLinesSchema;
const wageTypes = DbSchema.Payroll.WageTypes.WageTypesSchema;

describe("bank movements reconcile", () => {
  let instance: DbInstance;
  let db: PostgresDbInstance;
  let auth: ReturnType<typeof createAuth>;

  let userId: string;
  let cookie: string;
  let organizationId: string;
  let clientId: string;
  let bankRelationId: string;
  let statementId: string;
  let incomeAccountId: string;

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
    streamId,
  }: {
    path: string;
    method?: "GET" | "POST";
    body?: unknown;
    cookie?: string;
    streamId?: string;
  }): Promise<Response> => {
    const app = new OpenAPIHono<ApiEnv>();

    app.use("*", loadDbMiddleware({ db: instance }));
    app.use("*", loadAuthMiddleware({ db: instance, mail: null }));
    app.use("*", loadCallerMiddleware());

    const resource = BankMovementsReconcileHandlers.create({ app });
    resource.useCustomMiddleware();
    resource.register();

    return await app.request(path, {
      method,
      headers: {
        ...(nonNullish(sessionCookie) && { Cookie: sessionCookie }),
        ...(nonNullish(streamId) && { [STREAM_ID_HEADER]: streamId }),
        ...(nonNullish(body) && { "Content-Type": "application/json" }),
      },
      ...(nonNullish(body) && { body: JSON.stringify(body) }),
    });
  };

  const createMovement = async ({
    amount = 1000n,
    creditorReference = null,
  }: {
    amount?: bigint;
    creditorReference?: string | null;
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

  const createIssuedPayslip = async (): Promise<string> => {
    const march = { startOn: new Date("2026-03-01"), endOn: new Date("2026-03-31") };

    const [batch] = await db
      .insert(batches)
      .values({ organizationId: organizationId, ...march })
      .returning();
    assertNonNullish(batch);

    const [employee] = await db
      .insert(employees)
      .values({
        organizationId: organizationId,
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

    const employmentId = await insertEmployment({
      db,
      organizationId: organizationId,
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
        organizationId: organizationId,
        batchId: batch.id,
        employmentId,
        positionId: position.id,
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
      organizationId: organizationId,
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

    const user = await signUp({ email: "bank-movements-reconcile@test.local" });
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
    incomeAccountId = await leafAccountId(db, organizationId, AccountType.INCOME);
  });

  afterAll(async () => {
    await resetDb(db);
    await instance.close();
  });

  const reconcile = ({
    movementId,
    body,
    cookie: sessionCookie,
  }: {
    movementId: string;
    body: unknown;
    cookie?: string;
  }) =>
    request({
      path: `/banking/movements/${movementId}/reconcile`,
      method: "POST",
      body,
      cookie: sessionCookie,
    });

  test("answers 401 without a session", async () => {
    const movementId = await createMovement({});

    const response = await reconcile({
      movementId,
      body: { type: "account", accountId: incomeAccountId, description: null },
    });

    expect(response.status).toBe(401);
  });

  test("books a movement on an account", async () => {
    const movementId = await createMovement({});

    const response = await reconcile({
      movementId,
      body: { type: "account", accountId: incomeAccountId, description: "Capital contribution" },
      cookie,
    });

    expect(response.status).toBe(200);
    const { bankMovement } =
      ApiSchema.BankMovementsReconcile.ReconcileBankMovementResponseSchema.parse(
        await response.json(),
      );
    expect(bankMovement.id).toBe(movementId);
    expect(bankMovement.status).toBe(BankMovementStatus.RECONCILED);
  });

  test("pays an invoice with a movement", async () => {
    const { id: invoiceId } = await openInvoice();
    const movementId = await createMovement({});

    const response = await reconcile({
      movementId,
      body: { type: "invoice", invoiceId },
      cookie,
    });

    expect(response.status).toBe(200);
    const { bankMovement } =
      ApiSchema.BankMovementsReconcile.ReconcileBankMovementResponseSchema.parse(
        await response.json(),
      );
    expect(bankMovement.status).toBe(BankMovementStatus.RECONCILED);
  });

  test("pays a payslip with a movement", async () => {
    const payslipId = await createIssuedPayslip();
    const movementId = await createMovement({ amount: -600000n });

    const response = await reconcile({
      movementId,
      body: { type: "payslip", payslipId },
      cookie,
    });

    expect(response.status).toBe(200);
    const { bankMovement } =
      ApiSchema.BankMovementsReconcile.ReconcileBankMovementResponseSchema.parse(
        await response.json(),
      );
    expect(bankMovement.status).toBe(BankMovementStatus.RECONCILED);

    const [payslip] = await db.select().from(payslips).where(eq(payslips.id, payslipId));
    expect(payslip?.status).toBe(PayslipStatus.PAID);
  });

  test("answers 422 with the reason to a movement of another amount than the payslip", async () => {
    const consoleError = spyOn(console, "error").mockImplementation(() => {});

    try {
      const payslipId = await createIssuedPayslip();
      const movementId = await createMovement({ amount: -500000n });

      const response = await reconcile({
        movementId,
        body: { type: "payslip", payslipId },
        cookie,
      });

      expect(response.status).toBe(422);
      const error = CommonSchema.Error.ErrorSchema.parse(await response.json());
      expect(error.code).toBe(ErrorCode.REJECTED);
      expect(error.error).toContain("does not match the amount to pay");
      expect(consoleError).toHaveBeenCalled();
    } finally {
      consoleError.mockRestore();
    }
  });

  test("answers 400 to a reconciliation without a type", async () => {
    const movementId = await createMovement({});

    const response = await reconcile({
      movementId,
      body: { accountId: incomeAccountId, description: null },
      cookie,
    });

    expect(response.status).toBe(400);
  });

  test("answers 422 with the reason to a movement already reconciled", async () => {
    const consoleError = spyOn(console, "error").mockImplementation(() => {});

    try {
      const movementId = await createMovement({});
      const body = { type: "account", accountId: incomeAccountId, description: null };
      await reconcile({ movementId, body, cookie });

      const response = await reconcile({ movementId, body, cookie });

      expect(response.status).toBe(422);
      const error = CommonSchema.Error.ErrorSchema.parse(await response.json());
      expect(error.code).toBe(ErrorCode.REJECTED);
      expect(error.error).toContain("is reconciled and cannot be reconciled");
      expect(consoleError).toHaveBeenCalled();
    } finally {
      consoleError.mockRestore();
    }
  });

  testStreamId({
    name: "reconciling a movement with an invoice",
    db: () => db,
    tables: ["invoices", "journal_entries", "movements"],
    seed: async () => ({
      movementId: await createMovement({}),
      invoiceId: (await openInvoice()).id,
    }),
    request: ({ seeded: { movementId, invoiceId }, streamId }) =>
      request({
        path: `/banking/movements/${movementId}/reconcile`,
        method: "POST",
        body: { type: "invoice", invoiceId },
        cookie,
        streamId,
      }),
  });

  testStreamId({
    name: "reconciling a movement with a payslip",
    db: () => db,
    tables: ["journal_entries", "movements"],
    seed: async () => ({
      movementId: await createMovement({ amount: -600000n }),
      payslipId: await createIssuedPayslip(),
    }),
    request: ({ seeded: { movementId, payslipId }, streamId }) =>
      request({
        path: `/banking/movements/${movementId}/reconcile`,
        method: "POST",
        body: { type: "payslip", payslipId },
        cookie,
        streamId,
      }),
  });

  testStreamId({
    name: "reconciling a movement with an account",
    db: () => db,
    tables: ["journal_entries", "movements"],
    seed: () => createMovement({}),
    request: ({ seeded: movementId, streamId }) =>
      request({
        path: `/banking/movements/${movementId}/reconcile`,
        method: "POST",
        body: { type: "account", accountId: incomeAccountId, description: null },
        cookie,
        streamId,
      }),
  });
});
