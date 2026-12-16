import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { assertNonNullish } from "@usenullish/nullish-common";
import {
  BankMovementStatus,
  CivilStatus,
  DbSchema,
  InvoiceStatus,
  LegalSex,
  PayslipStatus,
} from "@usenullish/nullish-schema/db";
import { envDbUrl } from "@usenullish/nullish-env";
import { DbCollectionMovementSummaries } from "../../../src/banking/composites/movement-summaries";
import { OpenInvoiceService } from "../../../src/billing/services/invoices/invoice.open";
import type { InvoiceServiceArgs } from "../../../src/billing/services/invoices/_invoice";
import {
  TEST_USER_ID,
  createBankRelation,
  createBankStatement,
  createClient,
  createDraftInvoice,
  createLine,
  createOrganization,
  insertEmployment,
  randomDedupeHash,
  resetDb,
  seedUsers,
  workingScheduleIdOf,
} from "../../_test-utils";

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

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("DbCollectionMovementSummaries", () => {
  let orgId: string;
  let clientId: string;
  let bankRelationId: string;
  let statementId: string;

  let invoiceId: string;
  let paymentReference: string;

  const openInvoice = async (): Promise<{
    id: string;
    paymentReference: string;
  }> => {
    const id = await createDraftInvoice(db, {
      organizationId: orgId,
      clientId,
    });
    await createLine(db, id, "Item line", { unitPrice: 1000n });

    const result = await OpenInvoiceService.create({
      db: db as unknown as InvoiceServiceArgs["db"],
      userId: TEST_USER_ID,
      invoiceId: id as InvoiceServiceArgs["invoiceId"],
    }).open();
    if (result.status !== "success") {
      throw new Error(`Failed to open invoice ${id} for test setup`);
    }

    const [row] = await db.select().from(invoices).where(eq(invoices.id, id));
    assertNonNullish(row?.paymentReference);

    return { id, paymentReference: row.paymentReference };
  };

  const createMovement = async ({
    amount = 1000n,
    creditorReference = null,
    counterpartyIban = null,
    status = BankMovementStatus.UNRECONCILED,
  }: {
    amount?: bigint;
    creditorReference?: string | null;
    counterpartyIban?: string | null;
    status?: BankMovementStatus;
  }): Promise<string> => {
    const [row] = await db
      .insert(movements)
      .values({
        organizationId: orgId,
        bankRelationId,
        statementId,
        bankReference: crypto.randomUUID(),
        dedupeHash: randomDedupeHash(),
        bookedOn: new Date("2026-10-05"),
        amount,
        currency: "CHF",
        creditorReference,
        counterpartyIban,
        status,
      })
      .returning();
    assertNonNullish(row);
    return row.id;
  };

  const qrReference = (reference: string): string => `000000${reference}0`;

  const list = (filters?: { status?: BankMovementStatus }) =>
    DbCollectionMovementSummaries.create({
      db,
      userId: TEST_USER_ID,
      foreignKeyId: bankRelationId,
    }).list({
      pagination: { limit: 50, offset: 0 },
      sort: { field: "createdAt", direction: "asc" },
      filters,
    });

  const listSuggestedInvoiceIds = async (filters?: {
    status?: BankMovementStatus;
  }): Promise<Map<string, string | null>> => {
    const result = await list(filters);

    expect(result.status).toBe("success");
    if (result.status !== "success") return new Map();

    return new Map(
      result.result.data.map(({ movement, suggestion }) => [
        movement.id,
        suggestion?.type === "invoice" ? suggestion.invoiceSummary.invoice.id : null,
      ]),
    );
  };

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);

    orgId = await createOrganization(db, TEST_USER_ID);
    await db.insert(periods).values({
      organizationId: orgId,
      startOn: new Date("2026-01-01"),
      endOn: new Date("2026-12-31"),
    });
    clientId = await createClient(db, orgId);

    bankRelationId = await createBankRelation(db, orgId);
    statementId = await createBankStatement(db, {
      organizationId: orgId,
      bankRelationId,
    });

    ({ id: invoiceId, paymentReference } = await openInvoice());
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  test("suggests the open invoice of the QR reference of money in", async () => {
    const movementId = await createMovement({
      creditorReference: qrReference(paymentReference),
    });

    const suggestions = await listSuggestedInvoiceIds();

    expect(suggestions.get(movementId)).toBe(invoiceId);
  });

  test("suggests the open invoice of the creditor reference of money in", async () => {
    const movementId = await createMovement({
      creditorReference: `RF00${paymentReference}`,
    });

    const suggestions = await listSuggestedInvoiceIds();

    expect(suggestions.get(movementId)).toBe(invoiceId);
  });

  test("returns the amounts of the suggested invoice", async () => {
    const movementId = await createMovement({
      creditorReference: qrReference(paymentReference),
    });

    const result = await list();

    expect(result.status).toBe("success");
    if (result.status !== "success") return;
    const summary = result.result.data.find(({ movement }) => movement.id === movementId);
    expect(summary?.suggestion).toMatchObject({
      type: "invoice",
      invoiceSummary: { amounts: { balance: { remaining: 1000n } } },
    });
  });

  test("suggests no invoice for money in without a reference", async () => {
    const movementId = await createMovement({});

    const suggestions = await listSuggestedInvoiceIds();

    expect(suggestions.get(movementId)).toBeNull();
  });

  test("suggests no invoice for money out", async () => {
    const movementId = await createMovement({
      amount: -1000n,
      creditorReference: qrReference(paymentReference),
    });

    const suggestions = await listSuggestedInvoiceIds();

    expect(suggestions.get(movementId)).toBeNull();
  });

  test("suggests no invoice for an ignored movement", async () => {
    const movementId = await createMovement({
      creditorReference: qrReference(paymentReference),
      status: BankMovementStatus.IGNORED,
    });

    const suggestions = await listSuggestedInvoiceIds();

    expect(suggestions.get(movementId)).toBeNull();
  });

  test("suggests the paid invoice of the QR reference of money in", async () => {
    const paid = await openInvoice();
    await db.update(invoices).set({ status: InvoiceStatus.PAID }).where(eq(invoices.id, paid.id));
    const movementId = await createMovement({
      creditorReference: qrReference(paid.paymentReference),
    });

    const suggestions = await listSuggestedInvoiceIds();

    expect(suggestions.get(movementId)).toBe(paid.id);
  });

  test("suggests no invoice for a voided invoice", async () => {
    const voided = await openInvoice();
    await db.update(invoices).set({ status: InvoiceStatus.VOID }).where(eq(invoices.id, voided.id));
    const movementId = await createMovement({
      creditorReference: qrReference(voided.paymentReference),
    });

    const suggestions = await listSuggestedInvoiceIds();

    expect(suggestions.get(movementId)).toBeNull();
  });

  test("suggests no invoice for a reference of no invoice", async () => {
    const movementId = await createMovement({
      creditorReference: qrReference("00000000000000000000"),
    });

    const suggestions = await listSuggestedInvoiceIds();

    expect(suggestions.get(movementId)).toBeNull();
  });

  test("lists only the movements matching the filters", async () => {
    const ignoredId = await createMovement({
      status: BankMovementStatus.IGNORED,
    });

    const result = await list({ status: BankMovementStatus.IGNORED });

    expect(result.status).toBe("success");
    if (result.status !== "success") return;
    expect(result.result.data.map(({ movement }) => movement.id)).toContain(ignoredId);
    expect(
      result.result.data.every(({ movement }) => movement.status === BankMovementStatus.IGNORED),
    ).toBeTrue();
  });

  describe("payslip", () => {
    const randomIban = (): string => {
      const bban = Array.from({ length: 17 }, () => Math.floor(Math.random() * 10)).join("");
      const checkDigits = 98n - (BigInt(`${bban}121700`) % 97n);
      return `CH${checkDigits.toString().padStart(2, "0")}${bban}`;
    };

    const march = {
      startOn: new Date("2026-03-01"),
      endOn: new Date("2026-03-31"),
    };
    const april = {
      startOn: new Date("2026-04-01"),
      endOn: new Date("2026-04-30"),
    };

    const wageTypeId = async (code: string): Promise<string> => {
      const [row] = await db
        .select({ id: wageTypes.id })
        .from(wageTypes)
        .where(and(eq(wageTypes.organizationId, orgId), eq(wageTypes.code, code)));
      assertNonNullish(row);
      return row.id;
    };

    const createEmployment = async (iban: string) => {
      const [employee] = await db
        .insert(employees)
        .values({
          organizationId: orgId,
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
        .values({
          organizationId: orgId,
          employeeId: employee.id,
          name: "Salary",
          iban,
        })
        .returning();
      assertNonNullish(employeeBankRelation);

      const employmentId = await insertEmployment({
        db,
        organizationId: orgId,
        employeeId: employee.id,
        startOn: new Date("2024-01-01"),
        workingScheduleId: await workingScheduleIdOf(db, orgId),
      });

      const [position] = await db
        .select()
        .from(positions)
        .where(eq(positions.employmentId, employmentId));
      assertNonNullish(position);

      return {
        employmentId,
        positionId: position.id,
        bankRelationId: employeeBankRelation.id,
      };
    };

    const createPayslip = async ({
      employment: { employmentId, positionId, bankRelationId: payslipBankRelationId },
      status = PayslipStatus.ISSUED,
      deduction,
      period = march,
    }: {
      employment: Awaited<ReturnType<typeof createEmployment>>;
      status?: PayslipStatus;
      deduction?: bigint;
      period?: typeof march;
    }): Promise<string> => {
      const [batch] = await db
        .insert(batches)
        .values({ organizationId: orgId, ...period })
        .returning();
      assertNonNullish(batch);

      const [payslip] = await db
        .insert(payslips)
        .values({
          organizationId: orgId,
          batchId: batch.id,
          employmentId,
          positionId,
          bankRelationId: payslipBankRelationId,
          ...period,
          currency: "CHF",
        })
        .returning();
      assertNonNullish(payslip);

      await db.insert(lines).values({
        organizationId: orgId,
        payslipId: payslip.id,
        wageTypeId: await wageTypeId("1000"),
        quantity: 1,
        unitPrice: 600000n,
      });

      if (deduction !== undefined) {
        await db.insert(lines).values({
          organizationId: orgId,
          payslipId: payslip.id,
          wageTypeId: await wageTypeId("2050"),
          quantity: 1,
          unitPrice: deduction,
        });
      }

      const transitions =
        status === PayslipStatus.PAID ? [PayslipStatus.ISSUED, PayslipStatus.PAID] : [status];

      for (const transition of transitions) {
        await db.update(payslips).set({ status: transition }).where(eq(payslips.id, payslip.id));
      }

      return payslip.id;
    };

    const listSuggestedPayslipIds = async (): Promise<Map<string, string | null>> => {
      const result = await list();

      expect(result.status).toBe("success");
      if (result.status !== "success") return new Map();

      return new Map(
        result.result.data.map(({ movement, suggestion }) => [
          movement.id,
          suggestion?.type === "payslip" ? suggestion.payslipSummary.payslip.id : null,
        ]),
      );
    };

    test("suggests the issued payslip paid to the IBAN of the counterparty for its amount to pay", async () => {
      const iban = randomIban();
      const payslipId = await createPayslip({
        employment: await createEmployment(iban),
      });
      const movementId = await createMovement({
        amount: -600000n,
        counterpartyIban: iban,
      });

      const suggestions = await listSuggestedPayslipIds();

      expect(suggestions.get(movementId)).toBe(payslipId);
    });

    test("returns the amount to pay of the suggested payslip", async () => {
      const iban = randomIban();
      await createPayslip({ employment: await createEmployment(iban) });
      const movementId = await createMovement({
        amount: -600000n,
        counterpartyIban: iban,
      });

      const result = await list();

      expect(result.status).toBe("success");
      if (result.status !== "success") return;
      const summary = result.result.data.find(({ movement }) => movement.id === movementId);
      expect(summary?.suggestion).toMatchObject({
        type: "payslip",
        payslipSummary: { aggregates: { toPayAmount: 600000n } },
      });
    });

    test("suggests the payslip of a negative amount to pay for money in", async () => {
      const iban = randomIban();
      const payslipId = await createPayslip({
        employment: await createEmployment(iban),
        deduction: 700000n,
      });
      const movementId = await createMovement({
        amount: 100000n,
        counterpartyIban: iban,
      });

      const suggestions = await listSuggestedPayslipIds();

      expect(suggestions.get(movementId)).toBe(payslipId);
    });

    test("suggests no payslip for another amount than the amount to pay", async () => {
      const iban = randomIban();
      await createPayslip({ employment: await createEmployment(iban) });
      const movementId = await createMovement({
        amount: -500000n,
        counterpartyIban: iban,
      });

      const suggestions = await listSuggestedPayslipIds();

      expect(suggestions.get(movementId)).toBeNull();
    });

    test("suggests no payslip for money in of the amount to pay", async () => {
      const iban = randomIban();
      await createPayslip({ employment: await createEmployment(iban) });
      const movementId = await createMovement({
        amount: 600000n,
        counterpartyIban: iban,
      });

      const suggestions = await listSuggestedPayslipIds();

      expect(suggestions.get(movementId)).toBeNull();
    });

    test("suggests no payslip for another IBAN", async () => {
      await createPayslip({ employment: await createEmployment(randomIban()) });
      const movementId = await createMovement({
        amount: -600000n,
        counterpartyIban: randomIban(),
      });

      const suggestions = await listSuggestedPayslipIds();

      expect(suggestions.get(movementId)).toBeNull();
    });

    test("suggests no payslip for a movement without IBAN", async () => {
      await createPayslip({ employment: await createEmployment(randomIban()) });
      const movementId = await createMovement({ amount: -600000n });

      const suggestions = await listSuggestedPayslipIds();

      expect(suggestions.get(movementId)).toBeNull();
    });

    test("suggests no payslip that is not issued", async () => {
      const iban = randomIban();
      const employment = await createEmployment(iban);
      await createPayslip({ employment, status: PayslipStatus.DRAFT });
      await createPayslip({
        employment,
        status: PayslipStatus.PAID,
        period: april,
      });
      const movementId = await createMovement({
        amount: -600000n,
        counterpartyIban: iban,
      });

      const suggestions = await listSuggestedPayslipIds();

      expect(suggestions.get(movementId)).toBeNull();
    });

    test("suggests no payslip for an ignored movement", async () => {
      const iban = randomIban();
      await createPayslip({ employment: await createEmployment(iban) });
      const movementId = await createMovement({
        amount: -600000n,
        counterpartyIban: iban,
        status: BankMovementStatus.IGNORED,
      });

      const suggestions = await listSuggestedPayslipIds();

      expect(suggestions.get(movementId)).toBeNull();
    });

    test("suggests no payslip when two issued payslips match the movement", async () => {
      const iban = randomIban();
      const employment = await createEmployment(iban);
      await createPayslip({ employment });
      await createPayslip({ employment, period: april });
      const movementId = await createMovement({
        amount: -600000n,
        counterpartyIban: iban,
      });

      const suggestions = await listSuggestedPayslipIds();

      expect(suggestions.get(movementId)).toBeNull();
    });

    test("suggests no payslip when two movements match the payslip", async () => {
      const iban = randomIban();
      await createPayslip({ employment: await createEmployment(iban) });
      const movementId = await createMovement({
        amount: -600000n,
        counterpartyIban: iban,
      });
      const otherMovementId = await createMovement({
        amount: -600000n,
        counterpartyIban: iban,
      });

      const suggestions = await listSuggestedPayslipIds();

      expect(suggestions.get(movementId)).toBeNull();
      expect(suggestions.get(otherMovementId)).toBeNull();
    });

    test("suggests the invoice and not the payslip for a movement matching both", async () => {
      const iban = randomIban();
      await createPayslip({
        employment: await createEmployment(iban),
        deduction: 601000n,
      });
      const movementId = await createMovement({
        amount: 1000n,
        creditorReference: qrReference(paymentReference),
        counterpartyIban: iban,
      });

      const result = await list();

      expect(result.status).toBe("success");
      if (result.status !== "success") return;
      const summary = result.result.data.find(({ movement }) => movement.id === movementId);
      expect(summary?.suggestion).toMatchObject({
        type: "invoice",
        invoiceSummary: { invoice: { id: invoiceId } },
      });
    });
  });
});
