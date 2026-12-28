import { and, eq, sql } from "drizzle-orm";
import type { drizzle } from "drizzle-orm/bun-sql";
import { assertNonNullish, type Nullable } from "@usenullish/nullish-common";
import {
  AccountType,
  DbSchema,
  DocumentType,
  InvoiceLineType,
  InvoiceStatus,
  VatType,
  LegalForm,
  MigrationProvider,
  CivilStatus,
  LegalSex,
  WorkingTime,
  ContactType,
  ContributionPayer,
  ContributionPeriodicity,
  IndividualContribution,
  WageRecurrence,
} from "@usenullish/nullish-schema/db";

type TestDb = ReturnType<typeof drizzle>;

export const TEST_USER_ID = "user-00000000-0000-4000-8000-000000000000";
export const TEST_OTHER_USER_ID = "user-11111111-1111-4111-8111-111111111111";

const users = DbSchema.Auth.Auth.users;
const organizations = DbSchema.Core.Organizations.OrganizationsSchema;
const periods = DbSchema.Ledger.Periods.PeriodsSchema;
const clients = DbSchema.Billing.Clients.ClientsSchema;
const invoices = DbSchema.Billing.Invoices.InvoicesSchema;
const lines = DbSchema.Billing.Invoices.LinesSchema;
const documentTemplates = DbSchema.Core.Documents.DocumentTemplatesSchema;
const templateContents = DbSchema.Core.Documents.TemplateContentsSchema;
const accounts = DbSchema.Ledger.Accounts.AccountsSchema;
const bankRelations = DbSchema.Core.Bank.BankRelationsSchema;
const vatRates = DbSchema.Core.Vat.VatRatesSchema;
const vatSettings = DbSchema.Core.Vat.VatSettingsSchema;
const migrations = DbSchema.Migration.Migrations.MigrationsSchema;
const employees = DbSchema.Payroll.Employees.EmployeesSchema;
const employeeBankRelations = DbSchema.Payroll.BankRelations.EmployeeBankRelationsSchema;
const employments = DbSchema.Payroll.Employments.EmploymentsSchema;
const positions = DbSchema.Payroll.Employments.PositionsSchema;
const workingSchedules = DbSchema.Payroll.WorkingSchedules.WorkingSchedulesSchema;
const wageTypes = DbSchema.Payroll.WageTypes.WageTypesSchema;
const wages = DbSchema.Payroll.Wages.WagesSchema;
const batches = DbSchema.Payroll.Batches.BatchesSchema;
const batchExchangeRates = DbSchema.Payroll.BatchExchangeRates.BatchExchangeRatesSchema;
const payslips = DbSchema.Payroll.Payslips.PayslipsSchema;
const individualContributionAmounts =
  DbSchema.Payroll.IndividualContributionAmounts.IndividualContributionAmountsSchema;

export const waitFor = async <T>(
  fn: () => Promise<T>,
  predicate: (value: T) => boolean,
  { timeoutMs = 8000, intervalMs = 25 }: { timeoutMs?: number; intervalMs?: number } = {},
): Promise<T> => {
  const deadline = Date.now() + timeoutMs;
  let value = await fn();
  while (!predicate(value)) {
    if (Date.now() >= deadline) {
      throw new Error("waitFor: condition was not met before the timeout");
    }
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
    value = await fn();
  }
  return value;
};

export const resetDb = async ({ db }: { db: TestDb }): Promise<void> => {
  await db.execute(sql`TRUNCATE auth.users, core.organizations, audit.logs CASCADE;`);
};

export const seedUser = async ({
  db,
  userId = TEST_USER_ID,
}: {
  db: TestDb;
  userId?: string;
}): Promise<void> => {
  await db.insert(users).values({
    id: userId,
    name: userId,
    email: `${userId}@test.dev`,
    createdAt: new Date(),
    updatedAt: new Date(),
  });
};

export const createOrganization = async ({
  db,
  withAddress,
  userId = TEST_USER_ID,
}: {
  db: TestDb;
  withAddress: boolean;
  userId?: string;
}): Promise<string> => {
  const [org] = await db.transaction(async (tx) => {
    await tx.execute(sql`SELECT auth.set_current_user_id(${userId})`);
    return tx
      .insert(organizations)
      .values({
        name: `Org ${crypto.randomUUID()}`,
        legalForm: LegalForm.LLC,
        ...(withAddress
          ? {
              address: "Bahnhofstrasse 1",
              postalCode: "8001",
              city: "Zürich",
              country: "CH",
            }
          : {}),
      })
      .returning();
  });
  assertNonNullish(org);
  await db.delete(periods).where(eq(periods.organizationId, org.id));
  return org.id;
};

export const createInvoice = async ({
  db,
  organizationId,
  vatRateId = null,
}: {
  db: TestDb;
  organizationId: string;
  vatRateId?: string | null;
}): Promise<string> => {
  const [clientRow] = await db
    .insert(clients)
    .values({ organizationId, name: "Test Client" })
    .returning();
  assertNonNullish(clientRow);

  const [invoice] = await db
    .insert(invoices)
    .values({
      organizationId,
      clientId: clientRow.id,
      issueOn: new Date("2026-01-01"),
      currency: "CHF",
      vatRateId,
    })
    .returning();
  assertNonNullish(invoice);
  return invoice.id;
};

export const openInvoice = async ({
  db,
  invoiceId,
}: {
  db: TestDb;
  invoiceId: string;
}): Promise<void> => {
  await db.update(invoices).set({ status: InvoiceStatus.OPEN }).where(eq(invoices.id, invoiceId));
};

export const createLine = async ({
  db,
  invoiceId,
  description,
}: {
  db: TestDb;
  invoiceId: string;
  description: string;
}): Promise<void> => {
  await db.insert(lines).values({
    organizationId: sql`(SELECT organization_id FROM billing.invoices WHERE id = ${invoiceId})`,
    invoiceId,
    type: InvoiceLineType.ITEM,
    description,
    quantity: 2,
    unitPrice: 1250n,
  });
};

export const createVatRate = async ({
  db,
  organizationId,
}: {
  db: TestDb;
  organizationId: string;
}): Promise<string> => {
  const [rate] = await db
    .insert(vatRates)
    .values({
      organizationId,
      code: "UN81",
      type: VatType.NET_RATE_TAX,
      rate: 8.1,
      netRate: 6.2,
      startOn: new Date("2024-01-01"),
    })
    .returning();
  assertNonNullish(rate);
  return rate.id;
};

export const createVatSettings = async ({
  db,
  organizationId,
}: {
  db: TestDb;
  organizationId: string;
}): Promise<void> => {
  await db.insert(vatSettings).values({ organizationId, vatNumber: "CHE-123.456.789 MWST" });
};

export const createTemplate = async ({
  db,
  organizationId,
  language = "en",
  type = DocumentType.INVOICE,
  html = "<html><body>Invoice [[ nullish.invoice.number ]] [% if nullish.qrBill %][[ nullish.qrBill | raw ]][% endif %]</body></html>",
}: {
  db: TestDb;
  organizationId: string;
  language?: string;
  type?: DocumentType;
  html?: string;
}): Promise<string> => {
  const [template] = await db
    .insert(documentTemplates)
    .values({
      organizationId,
      type,
      name: `Template ${crypto.randomUUID()}`,
    })
    .returning();
  assertNonNullish(template);

  const [content] = await db
    .insert(templateContents)
    .values({
      organizationId: template.organizationId,
      templateId: template.id,
      language,
      html,
    })
    .returning();
  assertNonNullish(content);

  return content.id;
};

export const createMigration = async ({
  db,
  organizationId,
  userId = TEST_USER_ID,
}: {
  db: TestDb;
  organizationId: string;
  userId?: string;
}): Promise<string> => {
  const [migration] = await db
    .insert(migrations)
    .values({ organizationId, userId, provider: MigrationProvider.BEXIO })
    .returning();
  assertNonNullish(migration);
  return migration.id;
};

export const createBankRelation = async ({
  db,
  organizationId,
}: {
  db: TestDb;
  organizationId: string;
}): Promise<string> => {
  const rows = await db
    .select({
      id: accounts.id,
      parentId: accounts.parentId,
      type: accounts.type,
    })
    .from(accounts)
    .where(eq(accounts.organizationId, organizationId));
  const parentIds = new Set(rows.map(({ parentId }) => parentId));
  const [leaf] = rows.filter(({ id, type }) => type === AccountType.ASSET && !parentIds.has(id));
  assertNonNullish(leaf);

  const [bankRelation] = await db
    .insert(bankRelations)
    .values({
      organizationId,
      name: "Main bank",
      iban: "CH9300762011623852957",
      currency: "CHF",
      accountId: leaf.id,
    })
    .returning();
  assertNonNullish(bankRelation);
  return bankRelation.id;
};

export const createEmployee = async ({
  db,
  organizationId,
}: {
  db: TestDb;
  organizationId: string;
}): Promise<string> => {
  const [row] = await db
    .insert(employees)
    .values({
      organizationId,
      lastName: "Muster",
      firstName: "Hans",
      legalSex: LegalSex.MALE,
      bornOn: new Date("1990-01-01"),
      nationality: "CH",
      civilStatus: CivilStatus.SINGLE,
      postalCode: "3000",
      city: "Bern",
      country: "CH",
      language: "de",
    })
    .returning();
  assertNonNullish(row);
  return row.id;
};

export const createEmployeeBankRelation = async ({
  db,
  organizationId,
  employeeId,
  disabledAt = null,
}: {
  db: TestDb;
  organizationId: string;
  employeeId: string;
  disabledAt?: Nullable<Date>;
}): Promise<string> => {
  const [row] = await db
    .insert(employeeBankRelations)
    .values({
      organizationId,
      employeeId,
      name: "Salary account",
      iban: "CH9300762011623852957",
      disabledAt,
    })
    .returning();
  assertNonNullish(row);
  return row.id;
};

export const createEmployment = async ({
  db,
  organizationId,
  employeeId,
  startOn = new Date("2026-01-01"),
  endOn = null,
}: {
  db: TestDb;
  organizationId: string;
  employeeId: string;
  startOn?: Date;
  endOn?: Nullable<Date>;
}): Promise<{ employmentId: string; positionId: string }> => {
  const [schedule] = await db
    .insert(workingSchedules)
    .values({ organizationId, weeklyHours: 42 })
    .returning();
  assertNonNullish(schedule);

  return await db.transaction(async (tx) => {
    const [employment] = await tx
      .insert(employments)
      .values({ organizationId, employeeId, startOn, endOn })
      .returning();
    assertNonNullish(employment);

    const [position] = await tx
      .insert(positions)
      .values({
        organizationId,
        employmentId: employment.id,
        startOn,
        endOn,
        workingTime: WorkingTime.STEADY,
        workingScheduleId: schedule.id,
        activityRate: 100,
      })
      .returning();
    assertNonNullish(position);

    return { employmentId: employment.id, positionId: position.id };
  });
};

export const changePosition = async ({
  db,
  organizationId,
  employmentId,
  positionId,
  startOn,
}: {
  db: TestDb;
  organizationId: string;
  employmentId: string;
  positionId: string;
  startOn: Date;
}): Promise<string> => {
  const [current] = await db.select().from(positions).where(eq(positions.id, positionId));
  assertNonNullish(current);

  return await db.transaction(async (tx) => {
    await tx
      .update(positions)
      .set({ endOn: new Date(startOn.getTime() - 24 * 60 * 60 * 1000) })
      .where(eq(positions.id, positionId));

    const [position] = await tx
      .insert(positions)
      .values({
        organizationId,
        employmentId,
        startOn,
        endOn: null,
        workingTime: WorkingTime.STEADY,
        workingScheduleId: current.workingScheduleId,
        activityRate: 80,
      })
      .returning();
    assertNonNullish(position);
    return position.id;
  });
};

export const wageTypeIdByCode = async ({
  db,
  organizationId,
  code,
}: {
  db: TestDb;
  organizationId: string;
  code: string;
}): Promise<string> => {
  const [row] = await db
    .select({ id: wageTypes.id })
    .from(wageTypes)
    .where(and(eq(wageTypes.organizationId, organizationId), eq(wageTypes.code, code)));
  assertNonNullish(row);
  return row.id;
};

export const createWage = async ({
  db,
  organizationId,
  employmentId,
  wageTypeId,
  startOn = new Date("2026-01-01"),
  endOn = null,
  quantity = 1,
  unitPrice = 600_000n,
  currency = "CHF",
  recurrence = WageRecurrence.MONTHLY,
}: {
  db: TestDb;
  organizationId: string;
  employmentId: string;
  wageTypeId: string;
  startOn?: Date;
  endOn?: Nullable<Date>;
  quantity?: number;
  unitPrice?: bigint;
  currency?: string;
  recurrence?: WageRecurrence;
}): Promise<string> => {
  const [row] = await db
    .insert(wages)
    .values({
      organizationId,
      employmentId,
      wageTypeId,
      startOn,
      endOn,
      quantity,
      unitPrice,
      currency,
      recurrence,
    })
    .returning();
  assertNonNullish(row);
  return row.id;
};

export const createIndividualContributionAmount = async ({
  db,
  organizationId,
  employmentId,
  code = null,
  startOn = new Date("2026-01-01"),
  endOn = null,
  payer = ContributionPayer.EMPLOYEE,
  amount = 25_000n,
  periodicity = ContributionPeriodicity.MONTHLY,
  currency = "CHF",
}: {
  db: TestDb;
  organizationId: string;
  employmentId: string;
  code?: Nullable<string>;
  startOn?: Date;
  endOn?: Nullable<Date>;
  payer?: ContributionPayer;
  amount?: bigint;
  periodicity?: ContributionPeriodicity;
  currency?: string;
}): Promise<string> => {
  const [row] = await db
    .insert(individualContributionAmounts)
    .values({
      organizationId,
      employmentId,
      contribution: IndividualContribution.OCCUPATIONAL_PENSION,
      code,
      startOn,
      endOn,
      payer,
      amount,
      periodicity,
      currency,
    })
    .returning();
  assertNonNullish(row);
  return row.id;
};

export const createBatch = async ({
  db,
  organizationId,
  startOn = new Date("2026-03-01"),
  endOn = new Date("2026-03-31"),
}: {
  db: TestDb;
  organizationId: string;
  startOn?: Date;
  endOn?: Date;
}): Promise<string> => {
  const [row] = await db.insert(batches).values({ organizationId, startOn, endOn }).returning();
  assertNonNullish(row);
  return row.id;
};

export const createPayslip = async ({
  db,
  organizationId,
  batchId,
  employmentId,
  positionId,
  startOn = new Date("2026-03-01"),
  endOn = new Date("2026-03-31"),
  currency = "CHF",
  exchangeRate = 1,
}: {
  db: TestDb;
  organizationId: string;
  batchId: string;
  employmentId: string;
  positionId: string;
  startOn?: Date;
  endOn?: Date;
  currency?: string;
  exchangeRate?: number;
}): Promise<string> => {
  if (currency !== "CHF") {
    await db
      .insert(batchExchangeRates)
      .values({ organizationId, batchId, currency, exchangeRate })
      .onConflictDoNothing();
  }

  const [row] = await db
    .insert(payslips)
    .values({
      organizationId,
      batchId,
      employmentId,
      positionId,
      startOn,
      endOn,
      currency,
      exchangeRate,
    })
    .returning();
  assertNonNullish(row);
  return row.id;
};

export const createContact = async ({
  db,
  organizationId,
  phone = "+41440000000",
}: {
  db: TestDb;
  organizationId: string;
  phone?: Nullable<string>;
}): Promise<string> => {
  const [row] = await db
    .insert(DbSchema.Core.Contacts.OrganizationContactsSchema)
    .values({
      organizationId,
      type: ContactType.PAYROLL,
      lastName: "Meier",
      firstName: "Petra",
      phone,
    })
    .returning();
  assertNonNullish(row);
  return row.id;
};
