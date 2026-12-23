import { assertNonNullish } from "@usenullish/nullish-common";
import { selectMany, type Tx } from "@usenullish/nullish-db";
import { baseCurrencySql } from "@usenullish/nullish-queries";
import {
  castText,
  DbSchema,
  DbView,
  EXCHANGE_RATE_ONE,
  PayslipContributionPayer,
  StatutoryContribution,
  WageRecurrence,
  WageTypeContribution,
} from "@usenullish/nullish-schema/db";
import { type Records, RecordsSchema } from "@usenullish/nullish-schema/records";
import { ViewsSchema } from "@usenullish/nullish-schema/views";
import {
  and,
  desc,
  eq,
  getTableColumns,
  gte,
  inArray,
  isNull,
  lte,
  ne,
  notExists,
  or,
  type SQL,
  sql,
} from "drizzle-orm";
import * as z from "zod";
import { convertBetweenCurrencies, convertToPayslipCurrency } from "./_currency";
import { sumLines } from "./lines";
import {
  isOrganizationContributionStatutoryBase,
  isOrganizationContributionWageType,
} from "./organization-contributions";
import { alias, type PgColumn } from "drizzle-orm/pg-core";

type Batch = Records["Payroll"]["Batches"]["Select"];
type Employment = Records["Payroll"]["Employments"]["Select"];
type Wage = Records["Payroll"]["Wages"]["Select"];
type Payslip = Records["Payroll"]["Payslips"]["Select"];

export type PayslipIds = [Payslip["id"], ...Payslip["id"][]];

type BatchDates = Pick<Batch, "startOn" | "endOn">;

const EmploymentToDraftSchema = z.strictObject({
  employment: RecordsSchema.Payroll.EmploymentsSchema.SelectEmploymentsSchema,
  positionId: RecordsSchema.Payroll.EmploymentsSchema.SelectPositionsSchema.shape.id,
  bankRelationId:
    RecordsSchema.Payroll.EmployeeBankRelationsSchema.SelectEmployeeBankRelationsSchema.shape.id.nullable(),
  payslip: RecordsSchema.Payroll.PayslipsSchema.SelectPayslipsSchema.pick({
    startOn: true,
    endOn: true,
  }),
});

export type EmploymentToDraft = z.infer<typeof EmploymentToDraftSchema>;

const PayslipWageSchema = z.strictObject({
  payslipId: RecordsSchema.Payroll.PayslipsSchema.SelectPayslipsSchema.shape.id,
  wage: RecordsSchema.Payroll.WagesSchema.SelectWagesSchema.pick({
    organizationId: true,
    wageTypeId: true,
    quantity: true,
    unitPrice: true,
    recurrence: true,
  }),
  days: RecordsSchema.Payroll.PayslipsSchema.SelectPayslipsSchema.pick({
    startOn: true,
    endOn: true,
  }),
});

export type PayslipWage = z.infer<typeof PayslipWageSchema>;

const PayslipStatutoryContributionSchema = z.strictObject({
  organizationId: RecordsSchema.Payroll.PayslipsSchema.SelectPayslipsSchema.shape.organizationId,
  payslip: z.strictObject({
    id: RecordsSchema.Payroll.PayslipsSchema.SelectPayslipsSchema.shape.id,
    employmentId: RecordsSchema.Payroll.PayslipsSchema.SelectPayslipsSchema.shape.employmentId,
    employeeId: RecordsSchema.Payroll.EmploymentsSchema.SelectEmploymentsSchema.shape.employeeId,
    startOn: RecordsSchema.Payroll.PayslipsSchema.SelectPayslipsSchema.shape.startOn,
    endOn: RecordsSchema.Payroll.PayslipsSchema.SelectPayslipsSchema.shape.endOn,
    employmentStartOn:
      RecordsSchema.Payroll.EmploymentsSchema.SelectEmploymentsSchema.shape.startOn,
  }),
  rate: RecordsSchema.Payroll.ContributionRatesSchema.SelectStatutoryContributionRatesSchema.pick({
    id: true,
    contribution: true,
    payer: true,
    retireeAnnualExemption: true,
    annualMaxSalary: true,
    smallSalaryAnnualLimit: true,
  }),
  base: RecordsSchema.Payroll.PayslipsSchema.SelectPayslipLinesSchema.shape.amount,
  hasRetireeExemption:
    ViewsSchema.Payroll.PayslipStatutoryScopeView.SelectPayslipStatutoryScopeView.shape
      .hasRetireeExemption,
  hasSmallSalaryExemption:
    ViewsSchema.Payroll.PayslipStatutoryScopeView.SelectPayslipStatutoryScopeView.shape
      .hasSmallSalaryExemption,
});

export type PayslipStatutoryContribution = z.infer<typeof PayslipStatutoryContributionSchema>;

const PayslipIndividualContributionAmountSchema = z.strictObject({
  payslipId: RecordsSchema.Payroll.PayslipsSchema.SelectPayslipsSchema.shape.id,
  contributionAmount:
    RecordsSchema.Payroll.IndividualContributionAmountsSchema
      .SelectIndividualContributionAmountsSchema,
});

export type PayslipIndividualContributionAmount = z.infer<
  typeof PayslipIndividualContributionAmountSchema
>;

const PayslipStatutoryAdminCostSchema = z.strictObject({
  organizationId: RecordsSchema.Payroll.PayslipsSchema.SelectPayslipsSchema.shape.organizationId,
  payslipId: RecordsSchema.Payroll.PayslipsSchema.SelectPayslipsSchema.shape.id,
  rate: RecordsSchema.Payroll.StatutoryAdminCostRatesSchema.SelectStatutoryAdminCostRatesSchema.pick(
    {
      id: true,
      payer: true,
    },
  ),
  base: RecordsSchema.Payroll.PayslipsSchema.SelectPayslipLinesSchema.shape.amount,
});

export type PayslipStatutoryAdminCost = z.infer<typeof PayslipStatutoryAdminCostSchema>;

const PayslipOrganizationContributionSchema = z.strictObject({
  organizationId: RecordsSchema.Payroll.PayslipsSchema.SelectPayslipsSchema.shape.organizationId,
  payslip: PayslipStatutoryContributionSchema.shape.payslip.pick({
    id: true,
    startOn: true,
    endOn: true,
    employmentStartOn: true,
  }),
  rate: RecordsSchema.Payroll.ContributionRatesSchema.SelectOrganizationContributionRatesSchema.pick(
    {
      id: true,
      contribution: true,
      code: true,
      payer: true,
      annualMinSalary: true,
      annualMaxSalary: true,
    },
  ),
  base: RecordsSchema.Payroll.PayslipsSchema.SelectPayslipLinesSchema.shape.amount,
});

export type PayslipOrganizationContribution = z.infer<typeof PayslipOrganizationContributionSchema>;

const currenciesTable = DbSchema.Core.Currencies.CurrenciesSchema;
const statutoryCurrenciesTable = alias(currenciesTable, "statutory_currencies");
const accountingSettingsTable = DbSchema.Core.Accounting.AccountingSettingsSchema;
const employmentsTable = DbSchema.Payroll.Employments.EmploymentsSchema;
const positionsTable = DbSchema.Payroll.Employments.PositionsSchema;
const bankRelationsTable = DbSchema.Payroll.BankRelations.EmployeeBankRelationsSchema;
const wagesTable = DbSchema.Payroll.Wages.WagesSchema;
const payslipsTable = DbSchema.Payroll.Payslips.PayslipsSchema;
const batchExchangeRatesTable = DbSchema.Payroll.BatchExchangeRates.BatchExchangeRatesSchema;
const individualContributionAmountsTable =
  DbSchema.Payroll.IndividualContributionAmounts.IndividualContributionAmountsSchema;
const payslipLinesTable = DbSchema.Payroll.Payslips.PayslipLinesSchema;
const wageTypesTable = DbSchema.Payroll.WageTypes.WageTypesSchema;
const wageTypeContributionsTable = DbSchema.Payroll.WageTypes.WageTypeContributionsSchema;
const statutoryContributionRatesTable =
  DbSchema.Payroll.StatutoryContributionRates.StatutoryContributionRatesSchema;
const statutoryScopeView = DbView.Payroll.PayslipStatutoryScope.PayslipStatutoryScopeView;
const payslipStatutoryContributionsTable =
  DbSchema.Payroll.Payslips.PayslipStatutoryContributionsSchema;
const statutoryAdminCostRatesTable =
  DbSchema.Payroll.StatutoryAdminCostRates.StatutoryAdminCostRatesSchema;
const employeesTable = DbSchema.Payroll.Employees.EmployeesSchema;
const employmentContributionsTable =
  DbSchema.Payroll.EmploymentContributions.EmploymentContributionsSchema;
const organizationContributionRatesTable =
  DbSchema.Payroll.OrganizationContributionRates.OrganizationContributionRatesSchema;

// Does the table's startOn/endOn covers the range, e.g. the batch or a payslip
const overlaps = ({
  table,
  range,
}: {
  table: { startOn: PgColumn; endOn: PgColumn };
  range: { startOn: PgColumn | Date; endOn: PgColumn | Date };
}): SQL | undefined =>
  and(lte(table.startOn, range.endOn), or(isNull(table.endOn), gte(table.endOn, range.startOn)));

// The days the table's startOn/endOn shares with the range, e.g. the batch or a payslip
const sharedDays = ({
  table,
  range,
}: {
  table: { startOn: PgColumn; endOn: PgColumn };
  range: { startOn: PgColumn | Date; endOn: PgColumn | Date };
}) => ({
  startOn: sql`greatest(${table.startOn}, ${range.startOn})`.mapWith(table.startOn),
  endOn: sql`least(${table.endOn}, ${range.endOn})`.mapWith(table.endOn),
});

// The employments without payslips for the batch (period) extended with their
// active bank account and position id for the same period.
export const listEmploymentsToDraft = async ({
  tx,
  organizationId,
  batch,
}: {
  tx: Tx;
  organizationId: Employment["organizationId"];
  batch: BatchDates;
}): Promise<EmploymentToDraft[]> => {
  const whereNoPayslips = notExists(
    tx
      .select()
      .from(payslipsTable)
      .where(
        and(
          eq(payslipsTable.employmentId, employmentsTable.id),
          lte(payslipsTable.startOn, batch.endOn),
          gte(payslipsTable.endOn, batch.startOn),
        ),
      ),
  );

  // One payslip per employment, with its position at the end of the batch. E.g. 80 % until 19 March
  // and 100 % from 20 March: one payslip for March, with the 100 % position. The wages, each with its
  // own dates, still pay 80 % until the 19th and 100 % from the 20th.
  // Swissdec ELM 6.0.1, Kap. 10.6.1: "Bei einer untermonatigen Änderung des Beschäftigungsgrads gilt
  // immer der Beschäftigungsgrad zum Zeitpunkt der Lohnauszahlung"
  const rows = await tx
    .selectDistinctOn([employmentsTable.id], {
      employment: getTableColumns(employmentsTable),
      positionId: positionsTable.id,
      bankRelationId: bankRelationsTable.id,
      // The payslip runs over the days of the month the employee works. E.g. for March:
      // - works all month: 1 to 31 March
      // - starts on 15 March: 15 to 31 March
      // - leaves on 10 March: 1 to 10 March
      payslip: sharedDays({ table: employmentsTable, range: batch }),
    })
    .from(employmentsTable)
    .innerJoin(
      positionsTable,
      and(
        eq(positionsTable.employmentId, employmentsTable.id),
        overlaps({ table: positionsTable, range: batch }),
      ),
    )
    .leftJoin(
      bankRelationsTable,
      and(
        eq(bankRelationsTable.employeeId, employmentsTable.employeeId),
        isNull(bankRelationsTable.disabledAt),
      ),
    )
    .where(
      and(
        eq(employmentsTable.organizationId, organizationId),
        overlaps({ table: employmentsTable, range: batch }),
        whereNoPayslips,
      ),
    )
    .orderBy(employmentsTable.id, desc(positionsTable.startOn));

  return rows.map((row) => EmploymentToDraftSchema.parse(row));
};

export const listBatchWages = ({
  tx,
  employmentIds,
  batch,
}: {
  tx: Tx;
  employmentIds: [Employment["id"], ...Employment["id"][]];
  batch: BatchDates;
}): Promise<Wage[]> =>
  selectMany({
    tx,
    table: wagesTable,
    schema: RecordsSchema.Payroll.WagesSchema.SelectWagesSchema,
    where: and(
      inArray(wagesTable.employmentId, employmentIds),
      overlaps({ table: wagesTable, range: batch }),
    ),
  });

// The wages of the payslips, each with the days of its payslip it is paid for. E.g. on a payslip from
// 1 to 31 March with a raise on 20 March, the old salary is paid from 1 to 19 March and the new one
// from 20 to 31 March. A wage outside its payslip is left out, e.g. an employee starting on 15 March
// gets a payslip from 15 to 31 March, a wage entered from 1 to 10 March gives no line.
//
// Unlike the positions, the database does not require a wage to lie within its employment, because a
// wage usually has no end and setting the exit of an employment would then have to cut its wages too.
export const listPayslipWages = async ({
  tx,
  payslipIds,
}: {
  tx: Tx;
  payslipIds: PayslipIds;
}): Promise<PayslipWage[]> => {
  const rows = await tx
    .select({
      payslipId: payslipsTable.id,
      wage: {
        organizationId: wagesTable.organizationId,
        wageTypeId: wagesTable.wageTypeId,
        quantity: wagesTable.quantity,
        unitPrice: wagesTable.unitPrice,
        recurrence: wagesTable.recurrence,
      },
      days: sharedDays({ table: wagesTable, range: payslipsTable }),
    })
    .from(payslipsTable)
    .innerJoin(
      wagesTable,
      and(
        eq(wagesTable.employmentId, payslipsTable.employmentId),
        overlaps({ table: wagesTable, range: payslipsTable }),
        ne(wagesTable.recurrence, WageRecurrence.YEARLY),
      ),
    )
    .where(inArray(payslipsTable.id, payslipIds))
    .orderBy(payslipsTable.id, wagesTable.startOn);

  return rows.map((row) => PayslipWageSchema.parse(row));
};

// The yearly wages of the payslips, each with its days of the year until the end of its payslip. A
// yearly wage is paid once a year, on the December payslip, or on the last payslip of an employment
// ending before, prorated by its days within the employment, e.g. a 13th salary of an employee
// starting on 1 June is paid 7/12 in December, and 4/12 on the last payslip of one leaving end of April.
export const listPayslipYearlyWages = async ({
  tx,
  payslipIds,
}: {
  tx: Tx;
  payslipIds: PayslipIds;
}): Promise<PayslipWage[]> => {
  const yearStartOn = sql`date_trunc('year', ${payslipsTable.startOn})::date`;
  const startOn = sql`greatest(${wagesTable.startOn}, ${yearStartOn}, ${employmentsTable.startOn})`;
  const endOn = sql`least(${wagesTable.endOn}, ${payslipsTable.endOn})`;

  const rows = await tx
    .select({
      payslipId: payslipsTable.id,
      wage: {
        organizationId: wagesTable.organizationId,
        wageTypeId: wagesTable.wageTypeId,
        quantity: wagesTable.quantity,
        unitPrice: wagesTable.unitPrice,
        recurrence: wagesTable.recurrence,
      },
      days: {
        startOn: startOn.mapWith(wagesTable.startOn),
        endOn: endOn.mapWith(wagesTable.endOn),
      },
    })
    .from(payslipsTable)
    .innerJoin(employmentsTable, eq(employmentsTable.id, payslipsTable.employmentId))
    .innerJoin(
      wagesTable,
      and(
        eq(wagesTable.employmentId, payslipsTable.employmentId),
        eq(wagesTable.recurrence, WageRecurrence.YEARLY),
        lte(startOn, endOn),
        or(
          eq(sql`extract(month from ${payslipsTable.startOn})`, 12),
          lte(employmentsTable.endOn, payslipsTable.endOn),
        ),
      ),
    )
    .where(inArray(payslipsTable.id, payslipIds))
    .orderBy(payslipsTable.id, wagesTable.startOn);

  return rows.map((row) => PayslipWageSchema.parse(row));
};

// The contribution amounts of the payslips, valid on at least one day of their payslip. E.g. an employee leaving
// on 10 March gets a payslip from 1 to 10 March, an amount starting on 15 March is left out.
export const listPayslipIndividualContributionAmounts = async ({
  tx,
  payslipIds,
}: {
  tx: Tx;
  payslipIds: PayslipIds;
}): Promise<PayslipIndividualContributionAmount[]> => {
  const rows = await tx
    .select({
      payslipId: payslipsTable.id,
      contributionAmount: getTableColumns(individualContributionAmountsTable),
    })
    .from(payslipsTable)
    .innerJoin(
      individualContributionAmountsTable,
      and(
        eq(individualContributionAmountsTable.employmentId, payslipsTable.employmentId),
        overlaps({ table: individualContributionAmountsTable, range: payslipsTable }),
      ),
    )
    .where(inArray(payslipsTable.id, payslipIds));

  return rows.map((row) => PayslipIndividualContributionAmountSchema.parse(row));
};

// This function returns the statutory contributions of the payslips:
// - one contribution for the AHV/IV/EO and one for the ALV per payslip, each at the rate valid on
//   the last day of the payslip;
// - its base is the sum of the payslip's lines subject to the AHV, minus its deductions subject to
//   the AHV;
// - only those the payslip pays, see the statutory scope;
// - with a flag telling whether the payslip has the retiree exemption, which the worker deducts;
// - with a flag telling whether the payslip has the small salary exemption, which the worker applies;
// Swissdec ELM 6.0.1, Kap. 8.1 AHV/ALV, Kap. 8.1.5 Rentnerfreibetrag and Kap. 5.1.2 Beitragspflicht
export const listStatutoryContributions = async ({
  tx,
  payslipIds,
}: {
  tx: Tx;
  payslipIds: PayslipIds;
}): Promise<PayslipStatutoryContribution[]> => {
  const alvWhere = or(
    ne(statutoryContributionRatesTable.contribution, StatutoryContribution.UNEMPLOYMENT_INSURANCE),
    eq(statutoryScopeView.paysUnemploymentInsurance, true),
  );

  const statutoryExchangeRate = sql`CASE WHEN ${statutoryContributionRatesTable.currency} = ${accountingSettingsTable.baseCurrency} THEN ${EXCHANGE_RATE_ONE} ELSE ${batchExchangeRatesTable.exchangeRate} END`;

  const convertAmount = <T extends PgColumn>(amount: T) =>
    convertBetweenCurrencies({
      amount,
      from: { exchangeRate: statutoryExchangeRate, decimals: statutoryCurrenciesTable.decimals },
      to: { exchangeRate: payslipsTable.exchangeRate, decimals: currenciesTable.decimals },
    }).mapWith(amount);

  const rows = await tx
    .select({
      organizationId: payslipsTable.organizationId,
      payslip: {
        id: payslipsTable.id,
        employmentId: payslipsTable.employmentId,
        employeeId: employmentsTable.employeeId,
        startOn: payslipsTable.startOn,
        endOn: payslipsTable.endOn,
        employmentStartOn: employmentsTable.startOn,
      },
      rate: {
        id: statutoryContributionRatesTable.id,
        contribution: statutoryContributionRatesTable.contribution,
        payer: statutoryContributionRatesTable.payer,
        retireeAnnualExemption: convertAmount(
          statutoryContributionRatesTable.retireeAnnualExemption,
        ),
        annualMaxSalary: convertAmount(statutoryContributionRatesTable.annualMaxSalary),
        smallSalaryAnnualLimit: convertAmount(
          statutoryContributionRatesTable.smallSalaryAnnualLimit,
        ),
      },
      statutoryExchangeRate: statutoryExchangeRate.mapWith(batchExchangeRatesTable.exchangeRate),
      base: sumLines(),
      hasRetireeExemption: statutoryScopeView.hasRetireeExemption,
      hasSmallSalaryExemption: statutoryScopeView.hasSmallSalaryExemption,
    })
    .from(payslipsTable)
    .innerJoin(employmentsTable, eq(employmentsTable.id, payslipsTable.employmentId))
    .innerJoin(currenciesTable, eq(currenciesTable.code, payslipsTable.currency))
    .innerJoin(
      accountingSettingsTable,
      eq(accountingSettingsTable.organizationId, payslipsTable.organizationId),
    )
    .innerJoin(
      statutoryScopeView,
      and(
        eq(statutoryScopeView.payslipId, payslipsTable.id),
        eq(statutoryScopeView.paysSocialSecurity, true),
      ),
    )
    .innerJoin(
      statutoryContributionRatesTable,
      overlaps({
        table: statutoryContributionRatesTable,
        range: { startOn: payslipsTable.endOn, endOn: payslipsTable.endOn },
      }),
    )
    .innerJoin(
      statutoryCurrenciesTable,
      eq(statutoryCurrenciesTable.code, statutoryContributionRatesTable.currency),
    )
    .leftJoin(
      batchExchangeRatesTable,
      and(
        eq(batchExchangeRatesTable.batchId, payslipsTable.batchId),
        eq(batchExchangeRatesTable.currency, statutoryContributionRatesTable.currency),
      ),
    )
    .innerJoin(payslipLinesTable, eq(payslipLinesTable.payslipId, payslipsTable.id))
    .innerJoin(wageTypesTable, eq(wageTypesTable.id, payslipLinesTable.wageTypeId))
    .innerJoin(
      wageTypeContributionsTable,
      and(
        eq(wageTypeContributionsTable.wageTypeId, wageTypesTable.id),
        eq(wageTypeContributionsTable.contribution, WageTypeContribution.SOCIAL_SECURITY),
      ),
    )
    .where(and(inArray(payslipsTable.id, payslipIds), alvWhere))
    .groupBy(
      payslipsTable.id,
      employmentsTable.id,
      statutoryContributionRatesTable.id,
      currenciesTable.code,
      statutoryCurrenciesTable.code,
      accountingSettingsTable.baseCurrency,
      batchExchangeRatesTable.exchangeRate,
      statutoryScopeView.hasRetireeExemption,
      statutoryScopeView.hasSmallSalaryExemption,
    );

  return rows.map(({ statutoryExchangeRate, ...row }) => {
    // Without the rate the converted amounts are null, i.e. no maximum salary nor exemption
    assertNonNullish(
      statutoryExchangeRate,
      `No exchange rate for the statutory amounts of payslip ${row.payslip.id}`,
    );

    return PayslipStatutoryContributionSchema.parse(row);
  });
};

// For each payslip, the contributions of the employee and the employer added up (e.g. the AHV/IV/EO),
// with the admin cost rate of the organization for that contribution.
//
// Note: the trigger that calculates the amount runs before each contribution row is written.
export const listStatutoryAdminCosts = async ({
  tx,
  payslipIds,
}: {
  tx: Tx;
  payslipIds: PayslipIds;
}): Promise<PayslipStatutoryAdminCost[]> => {
  const rows = await tx
    .select({
      organizationId: payslipsTable.organizationId,
      payslipId: payslipsTable.id,
      rate: {
        id: statutoryAdminCostRatesTable.id,
        payer: statutoryAdminCostRatesTable.payer,
      },
      base: sql`sum(${payslipStatutoryContributionsTable.amount})`.mapWith(
        payslipStatutoryContributionsTable.amount,
      ),
    })
    .from(payslipsTable)
    .innerJoin(
      payslipStatutoryContributionsTable,
      eq(payslipStatutoryContributionsTable.payslipId, payslipsTable.id),
    )
    .innerJoin(
      statutoryContributionRatesTable,
      eq(
        statutoryContributionRatesTable.id,
        payslipStatutoryContributionsTable.statutoryContributionRateId,
      ),
    )
    .innerJoin(
      statutoryAdminCostRatesTable,
      and(
        eq(statutoryAdminCostRatesTable.organizationId, payslipsTable.organizationId),
        eq(
          castText(statutoryAdminCostRatesTable.contribution),
          castText(statutoryContributionRatesTable.contribution),
        ),
        overlaps({
          table: statutoryAdminCostRatesTable,
          range: { startOn: payslipsTable.endOn, endOn: payslipsTable.endOn },
        }),
      ),
    )
    .where(inArray(payslipsTable.id, payslipIds))
    .groupBy(payslipsTable.id, statutoryAdminCostRatesTable.id);

  return rows.map((row) => PayslipStatutoryAdminCostSchema.parse(row));
};

// Matches the organization's rate with each contribution of the employment:
// - same contribution (e.g. KTG) and same code (e.g. "A1");
// - the rate for the employee's legal sex, or the rate for everyone;
// - the rate valid on the last day of the payslip.
const isEmploymentContributionRate = () =>
  and(
    eq(organizationContributionRatesTable.organizationId, payslipsTable.organizationId),
    eq(organizationContributionRatesTable.contribution, employmentContributionsTable.contribution),
    or(
      and(
        isNull(organizationContributionRatesTable.code),
        isNull(employmentContributionsTable.code),
      ),
      eq(organizationContributionRatesTable.code, employmentContributionsTable.code),
    ),
    or(
      isNull(organizationContributionRatesTable.legalSex),
      eq(organizationContributionRatesTable.legalSex, employeesTable.legalSex),
    ),
    overlaps({
      table: organizationContributionRatesTable,
      range: { startOn: payslipsTable.endOn, endOn: payslipsTable.endOn },
    }),
  );

// For each payslip, the rates of the organization the employment is insured in, with as base the
// lines subject to that contribution
const listOrganizationContributionsForWageTypes = async ({
  tx,
  payslipIds,
}: {
  tx: Tx;
  payslipIds: PayslipIds;
}): Promise<PayslipOrganizationContribution[]> => {
  const rows = await tx
    .select({
      organizationId: payslipsTable.organizationId,
      payslip: {
        id: payslipsTable.id,
        startOn: payslipsTable.startOn,
        endOn: payslipsTable.endOn,
        employmentStartOn: employmentsTable.startOn,
      },
      rate: {
        id: organizationContributionRatesTable.id,
        contribution: organizationContributionRatesTable.contribution,
        code: organizationContributionRatesTable.code,
        payer: organizationContributionRatesTable.payer,
        annualMinSalary: convertToPayslipCurrency({
          amount: organizationContributionRatesTable.annualMinSalary,
        }),
        annualMaxSalary: convertToPayslipCurrency({
          amount: organizationContributionRatesTable.annualMaxSalary,
        }),
      },
      base: sumLines(),
    })
    .from(payslipsTable)
    .innerJoin(employmentsTable, eq(employmentsTable.id, payslipsTable.employmentId))
    .innerJoin(currenciesTable, eq(currenciesTable.code, payslipsTable.currency))
    .innerJoin(
      accountingSettingsTable,
      eq(accountingSettingsTable.organizationId, payslipsTable.organizationId),
    )
    .innerJoin(
      baseCurrencySql.table,
      eq(baseCurrencySql.table.code, accountingSettingsTable.baseCurrency),
    )
    .innerJoin(employeesTable, eq(employeesTable.id, employmentsTable.employeeId))
    .innerJoin(
      employmentContributionsTable,
      eq(employmentContributionsTable.employmentId, employmentsTable.id),
    )
    .innerJoin(organizationContributionRatesTable, isEmploymentContributionRate())
    .innerJoin(payslipLinesTable, eq(payslipLinesTable.payslipId, payslipsTable.id))
    .innerJoin(wageTypesTable, eq(wageTypesTable.id, payslipLinesTable.wageTypeId))
    .innerJoin(
      wageTypeContributionsTable,
      and(
        eq(wageTypeContributionsTable.wageTypeId, wageTypesTable.id),
        isOrganizationContributionWageType(),
      ),
    )
    .where(inArray(payslipsTable.id, payslipIds))
    .groupBy(
      payslipsTable.id,
      employmentsTable.id,
      organizationContributionRatesTable.id,
      currenciesTable.code,
      baseCurrencySql.table.code,
    );

  return rows.map((row) => PayslipOrganizationContributionSchema.parse(row));
};

// For each payslip, the rates of the organization the employment is insured in whose base is the base
// of a statutory contribution, e.g. the FAK on the AHV salary, taken from the row of the employee since
// the employer's has the same base. Without that statutory contribution, e.g. a salary under the small
// salary limit, there is nothing to charge.
const listOrganizationContributionsForStatutory = async ({
  tx,
  payslipIds,
}: {
  tx: Tx;
  payslipIds: PayslipIds;
}): Promise<PayslipOrganizationContribution[]> => {
  const rows = await tx
    .select({
      organizationId: payslipsTable.organizationId,
      payslip: {
        id: payslipsTable.id,
        startOn: payslipsTable.startOn,
        endOn: payslipsTable.endOn,
        employmentStartOn: employmentsTable.startOn,
      },
      rate: {
        id: organizationContributionRatesTable.id,
        contribution: organizationContributionRatesTable.contribution,
        code: organizationContributionRatesTable.code,
        payer: organizationContributionRatesTable.payer,
        annualMinSalary: convertToPayslipCurrency({
          amount: organizationContributionRatesTable.annualMinSalary,
        }),
        annualMaxSalary: convertToPayslipCurrency({
          amount: organizationContributionRatesTable.annualMaxSalary,
        }),
      },
      base: payslipStatutoryContributionsTable.base,
    })
    .from(payslipsTable)
    .innerJoin(employmentsTable, eq(employmentsTable.id, payslipsTable.employmentId))
    .innerJoin(currenciesTable, eq(currenciesTable.code, payslipsTable.currency))
    .innerJoin(
      accountingSettingsTable,
      eq(accountingSettingsTable.organizationId, payslipsTable.organizationId),
    )
    .innerJoin(
      baseCurrencySql.table,
      eq(baseCurrencySql.table.code, accountingSettingsTable.baseCurrency),
    )
    .innerJoin(employeesTable, eq(employeesTable.id, employmentsTable.employeeId))
    .innerJoin(
      employmentContributionsTable,
      eq(employmentContributionsTable.employmentId, employmentsTable.id),
    )
    .innerJoin(organizationContributionRatesTable, isEmploymentContributionRate())
    .innerJoin(
      payslipStatutoryContributionsTable,
      and(
        eq(payslipStatutoryContributionsTable.payslipId, payslipsTable.id),
        eq(payslipStatutoryContributionsTable.payer, PayslipContributionPayer.EMPLOYEE),
      ),
    )
    .innerJoin(
      statutoryContributionRatesTable,
      and(
        eq(
          statutoryContributionRatesTable.id,
          payslipStatutoryContributionsTable.statutoryContributionRateId,
        ),
        isOrganizationContributionStatutoryBase(),
      ),
    )
    .where(inArray(payslipsTable.id, payslipIds));

  return rows.map((row) => PayslipOrganizationContributionSchema.parse(row));
};

export const listOrganizationContributions = async ({
  tx,
  payslipIds,
}: {
  tx: Tx;
  payslipIds: PayslipIds;
}): Promise<PayslipOrganizationContribution[]> => {
  const contributionsWageTypes = await listOrganizationContributionsForWageTypes({
    tx,
    payslipIds,
  });
  const contributionsStatutory = await listOrganizationContributionsForStatutory({
    tx,
    payslipIds,
  });

  return [...contributionsWageTypes, ...contributionsStatutory];
};
