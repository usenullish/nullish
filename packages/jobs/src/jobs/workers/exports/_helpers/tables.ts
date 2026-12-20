import type { DbStoreInitArgs } from "@usenullish/nullish-engine";
import {
  DbCollectionMovementJournal,
  DbCollectionMovements,
  DbCollectionStatements,
} from "@usenullish/nullish-engine/banking";
import {
  DbCollectionClientBillingSettings,
  DbCollectionClients,
  DbCollectionContacts,
  DbCollectionInvoiceJournal,
  DbCollectionInvoices,
  DbCollectionLines,
} from "@usenullish/nullish-engine/billing";
import {
  DbCollectionAccountingSettings,
  DbCollectionBankRelations,
  DbCollectionBillingSettings,
  DbCollectionOrganizationContacts,
  DbCollectionPayrollSettings,
  DbCollectionVatMethods,
  DbCollectionVatPeriods,
  DbCollectionVatRates,
  DbCollectionVatSettings,
} from "@usenullish/nullish-engine/core";
import {
  DbCollectionAccounts,
  DbCollectionPeriodJournal,
  DbCollectionPeriods,
  DbCollectionPostingManualVatPostings,
  DbCollectionSystemAccounts,
} from "@usenullish/nullish-engine/ledger";
import {
  DbCollectionBatchExchangeRates,
  DbCollectionBatchJournal,
  DbCollectionBatches,
  DbCollectionEmployeeBankRelations,
  DbCollectionEmployees,
  DbCollectionEmploymentContributions,
  DbCollectionEmployments,
  DbCollectionExemptionWaivers,
  DbCollectionIndividualContributionAmounts,
  DbCollectionOrganizationContributionRates,
  DbCollectionPayslipIndividualContributions,
  DbCollectionPayslipJournal,
  DbCollectionPayslipLines,
  DbCollectionPayslipOrganizationContributions,
  DbCollectionPayslipStatutoryAdminCosts,
  DbCollectionPayslipStatutoryContributions,
  DbCollectionPayslips,
  DbCollectionPositions,
  DbCollectionSalaryCertificateAttributes,
  DbCollectionSalaryCertificates,
  DbCollectionStatutoryAdminCostRates,
  DbCollectionWageTypeSummaries,
  DbCollectionWages,
  DbCollectionWorkingSchedules,
  DbStatutoryContributionRates,
} from "@usenullish/nullish-engine/payroll";
import { DbSchema } from "@usenullish/nullish-schema/db";
import { type Jobs, JobsSchema } from "@usenullish/nullish-schema/jobs";
import type { Records } from "@usenullish/nullish-schema/records";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import type { PgTable } from "drizzle-orm/pg-core";
import type * as z from "zod";
import { listAll, listChildren } from "./list";

interface ExportCollection<T> {
  table: PgTable;
  schema: z.ZodType<T>;
}

export interface ExportTable<T = unknown, TChild = unknown> {
  collection: ExportCollection<T> & { build: () => Promise<T[]> };
  childCollections?: (ExportCollection<TChild> & { build(parents: T[]): Promise<TChild[]> })[];
}

type SelectClients = Records["Billing"]["Clients"]["Select"];
type SelectInvoices = Records["Billing"]["Invoices"]["Select"];
type SelectBankRelations = Records["Core"]["BankRelations"]["Select"];
type SelectEmployees = Records["Payroll"]["Employees"]["Select"];
type SelectEmployments = Records["Payroll"]["Employments"]["Select"];
type SelectPayslips = Records["Payroll"]["Payslips"]["Select"];

const { ExportsSchema } = JobsSchema;

export const buildExportTables = ({
  storeArgs,
  organizationId,
}: {
  storeArgs: DbStoreInitArgs;
  organizationId: Jobs["Exports"]["Payload"]["organizationId"];
}): ExportTable[] => {
  const args = { ...storeArgs, foreignKeyId: organizationId };

  const listEmployees = () =>
    listAll({ list: (query) => DbCollectionEmployees.create(args).list(query) });

  return [
    {
      collection: {
        table: DbSchema.Core.Accounting.AccountingSettingsSchema,
        schema: ApiSchema.AccountingSettings.AccountingSettingsResponseSchema,
        build: () =>
          listAll({ list: (query) => DbCollectionAccountingSettings.create(args).list(query) }),
      },
    },
    {
      collection: {
        table: DbSchema.Core.Billing.BillingSettingsSchema,
        schema: ApiSchema.BillingSettings.BillingSettingsResponseSchema,
        build: () =>
          listAll({ list: (query) => DbCollectionBillingSettings.create(args).list(query) }),
      },
    },
    {
      collection: {
        table: DbSchema.Core.Vat.VatSettingsSchema,
        schema: ApiSchema.VatSettings.VatSettingsResponseSchema,
        build: () => listAll({ list: (query) => DbCollectionVatSettings.create(args).list(query) }),
      },
    },
    {
      collection: {
        table: DbSchema.Core.Vat.VatMethodsSchema,
        schema: ApiSchema.VatMethods.VatMethodsResponseSchema,
        build: () => listAll({ list: (query) => DbCollectionVatMethods.create(args).list(query) }),
      },
    },
    {
      collection: {
        table: DbSchema.Core.Vat.VatRatesSchema,
        schema: ApiSchema.VatRates.VatRatesResponseSchema,
        build: () => listAll({ list: (query) => DbCollectionVatRates.create(args).list(query) }),
      },
    },
    {
      collection: {
        table: DbSchema.Core.Vat.VatPeriodsSchema,
        schema: ApiSchema.VatPeriods.VatPeriodsResponseSchema,
        build: () => listAll({ list: (query) => DbCollectionVatPeriods.create(args).list(query) }),
      },
    },
    {
      collection: {
        table: DbSchema.Ledger.Accounts.AccountsSchema,
        schema: ApiSchema.Accounts.AccountsResponseSchema,
        build: () => listAll({ list: (query) => DbCollectionAccounts.create(args).list(query) }),
      },
    },
    {
      collection: {
        table: DbSchema.Ledger.SystemAccounts.SystemAccountsSchema,
        schema: ApiSchema.SystemAccounts.SystemAccountSchema,
        build: () =>
          listAll({ list: (query) => DbCollectionSystemAccounts.create(args).list(query) }),
      },
    },
    {
      collection: {
        table: DbSchema.Ledger.Periods.PeriodsSchema,
        schema: ApiSchema.Periods.PeriodsResponseSchema,
        build: () => listAll({ list: (query) => DbCollectionPeriods.create(args).list(query) }),
      },
    },
    {
      collection: {
        table: DbSchema.Ledger.PeriodJournal.PeriodJournalEntriesSchema,
        schema: ExportsSchema.ExportPeriodJournalEntriesSchema,
        build: () =>
          listAll({ list: (query) => DbCollectionPeriodJournal.create(args).list(query) }),
      },
    },
    {
      collection: {
        table: DbSchema.Ledger.PostingManualVatPostings.PostingManualVatPostingsSchema,
        schema: ExportsSchema.ExportPostingManualVatPostingsSchema,
        build: () =>
          listAll({
            list: (query) => DbCollectionPostingManualVatPostings.create(args).list(query),
          }),
      },
    },
    {
      collection: {
        table: DbSchema.Billing.Clients.ClientsSchema,
        schema: ApiSchema.Clients.ClientsResponseSchema,
        build: () => listAll({ list: (query) => DbCollectionClients.create(args).list(query) }),
      },
      childCollections: [
        {
          table: DbSchema.Billing.Clients.ContactsSchema,
          schema: ApiSchema.Contacts.ContactsResponseSchema,
          build: (parents: SelectClients[]) =>
            listChildren({
              parents,
              list:
                ({ id }) =>
                (query) =>
                  DbCollectionContacts.create({ ...storeArgs, foreignKeyId: id }).list(query),
            }),
        },
        {
          table: DbSchema.Billing.ClientBilling.ClientBillingSettingsSchema,
          schema: ApiSchema.ClientBillingSettings.ClientBillingSettingsResponseSchema,
          build: (parents: SelectClients[]) =>
            listChildren({
              parents,
              list:
                ({ id }) =>
                (query) =>
                  DbCollectionClientBillingSettings.create({
                    ...storeArgs,
                    foreignKeyId: id,
                  }).list(query),
            }),
        },
      ],
    },
    {
      collection: {
        table: DbSchema.Billing.Invoices.InvoicesSchema,
        schema: ApiSchema.Invoices.InvoiceSchema,
        build: () => listAll({ list: (query) => DbCollectionInvoices.create(args).list(query) }),
      },
      childCollections: [
        {
          table: DbSchema.Billing.Invoices.LinesSchema,
          schema: ApiSchema.Lines.LinesResponseSchema,
          build: (parents: SelectInvoices[]) =>
            listChildren({
              parents,
              list:
                ({ id }) =>
                (query) =>
                  DbCollectionLines.create({ ...storeArgs, foreignKeyId: id }).list(query),
            }),
        },
      ],
    },
    {
      collection: {
        table: DbSchema.Billing.InvoiceJournal.InvoiceJournalEntriesSchema,
        schema: ExportsSchema.ExportInvoiceJournalEntriesSchema,
        build: () =>
          listAll({ list: (query) => DbCollectionInvoiceJournal.create(args).list(query) }),
      },
    },
    {
      collection: {
        table: DbSchema.Core.Bank.BankRelationsSchema,
        schema: ApiSchema.BankRelations.BankRelationsResponseSchema,
        build: () =>
          listAll({ list: (query) => DbCollectionBankRelations.create(args).list(query) }),
      },
      childCollections: [
        {
          table: DbSchema.Banking.Movements.MovementsSchema,
          schema: ApiSchema.BankMovements.BankMovementSchema,
          build: (parents: SelectBankRelations[]) =>
            listChildren({
              parents,
              list:
                ({ id }) =>
                (query) =>
                  DbCollectionMovements.create({ ...storeArgs, foreignKeyId: id }).list(query),
            }),
        },
      ],
    },
    {
      collection: {
        table: DbSchema.Banking.Statements.StatementsSchema,
        schema: ExportsSchema.ExportStatementsSchema,
        build: () => listAll({ list: (query) => DbCollectionStatements.create(args).list(query) }),
      },
    },
    {
      collection: {
        table: DbSchema.Banking.MovementJournal.MovementJournalEntriesSchema,
        schema: ExportsSchema.ExportMovementJournalEntriesSchema,
        build: () =>
          listAll({ list: (query) => DbCollectionMovementJournal.create(args).list(query) }),
      },
    },
    {
      collection: {
        table: DbSchema.Core.Payroll.PayrollSettingsSchema,
        schema: ExportsSchema.ExportPayrollSettingsSchema,
        build: () =>
          listAll({ list: (query) => DbCollectionPayrollSettings.create(args).list(query) }),
      },
    },
    {
      collection: {
        table: DbSchema.Core.Contacts.OrganizationContactsSchema,
        schema: ApiSchema.OrganizationContacts.OrganizationContactsResponseSchema,
        build: () =>
          listAll({ list: (query) => DbCollectionOrganizationContacts.create(args).list(query) }),
      },
    },
    {
      collection: {
        table: DbSchema.Payroll.WorkingSchedules.WorkingSchedulesSchema,
        schema: ApiSchema.WorkingSchedules.WorkingSchedulesResponseSchema,
        build: () =>
          listAll({ list: (query) => DbCollectionWorkingSchedules.create(args).list(query) }),
      },
    },
    {
      collection: {
        table: DbSchema.Payroll.WageTypes.WageTypesSchema,
        schema: ApiSchema.WageTypeSummaries.WageTypeSummarySchema,
        build: () =>
          listAll({ list: (query) => DbCollectionWageTypeSummaries.create(args).list(query) }),
      },
    },
    {
      collection: {
        table: DbSchema.Payroll.StatutoryContributionRates.StatutoryContributionRatesSchema,
        schema: ApiSchema.ContributionRateSummaries.StatutoryContributionRateResponseSchema,
        build: () =>
          listAll({
            list: ({ pagination }) =>
              DbStatutoryContributionRates.create(storeArgs).list({
                pagination,
                sort: { field: "startOn", direction: "asc" },
              }),
          }),
      },
    },
    {
      collection: {
        table: DbSchema.Payroll.OrganizationContributionRates.OrganizationContributionRatesSchema,
        schema: ApiSchema.OrganizationContributionRates.OrganizationContributionRatesResponseSchema,
        build: () =>
          listAll({
            list: (query) => DbCollectionOrganizationContributionRates.create(args).list(query),
          }),
      },
    },
    {
      collection: {
        table: DbSchema.Payroll.StatutoryAdminCostRates.StatutoryAdminCostRatesSchema,
        schema: ApiSchema.StatutoryAdminCostRates.StatutoryAdminCostRatesResponseSchema,
        build: () =>
          listAll({
            list: (query) => DbCollectionStatutoryAdminCostRates.create(args).list(query),
          }),
      },
    },
    {
      collection: {
        table: DbSchema.Payroll.Employees.EmployeesSchema,
        schema: ApiSchema.Employees.EmployeeResponseSchema,
        build: listEmployees,
      },
      childCollections: [
        {
          table: DbSchema.Payroll.BankRelations.EmployeeBankRelationsSchema,
          schema: ApiSchema.EmployeeBankRelations.EmployeeBankRelationResponseSchema,
          build: (parents: SelectEmployees[]) =>
            listChildren({
              parents,
              list:
                ({ id }) =>
                (query) =>
                  DbCollectionEmployeeBankRelations.create({ ...storeArgs, foreignKeyId: id }).list(
                    { ...query, filters: { includeDisabled: true } },
                  ),
            }),
        },
        {
          table: DbSchema.Payroll.SalaryCertificates.SalaryCertificatesSchema,
          schema: ApiSchema.SalaryCertificateSummaries.SalaryCertificateResponseSchema,
          build: (parents: SelectEmployees[]) =>
            listChildren({
              parents,
              list:
                ({ id }) =>
                (query) =>
                  DbCollectionSalaryCertificates.create({ ...storeArgs, foreignKeyId: id }).list(
                    query,
                  ),
            }),
        },
      ],
    },
    {
      collection: {
        table: DbSchema.Payroll.SalaryCertificates.SalaryCertificateAttributesSchema,
        schema: ApiSchema.SalaryCertificateAttributes.SalaryCertificateAttributesResponseSchema,
        build: () =>
          listAll({
            list: (query) => DbCollectionSalaryCertificateAttributes.create(args).list(query),
          }),
      },
    },
    {
      collection: {
        table: DbSchema.Payroll.Employments.EmploymentsSchema,
        schema: ApiSchema.EmployeeSummaries.EmploymentResponseSchema,
        build: async () =>
          listChildren({
            parents: await listEmployees(),
            list:
              ({ id }) =>
              (query) =>
                DbCollectionEmployments.create({ ...storeArgs, foreignKeyId: id }).list({
                  ...query,
                  filters: { includeEnded: true },
                }),
          }),
      },
      childCollections: [
        {
          table: DbSchema.Payroll.Employments.PositionsSchema,
          schema: ApiSchema.Positions.PositionResponseSchema,
          build: (parents: SelectEmployments[]) =>
            listChildren({
              parents,
              list:
                ({ id }) =>
                (query) =>
                  DbCollectionPositions.create({ ...storeArgs, foreignKeyId: id }).list({
                    ...query,
                    filters: { includeEnded: true },
                  }),
            }),
        },
        {
          table: DbSchema.Payroll.Wages.WagesSchema,
          schema: ApiSchema.Wages.WageResponseSchema,
          build: (parents: SelectEmployments[]) =>
            listChildren({
              parents,
              list:
                ({ id }) =>
                (query) =>
                  DbCollectionWages.create({ ...storeArgs, foreignKeyId: id }).list(query),
            }),
        },
        {
          table: DbSchema.Payroll.EmploymentContributions.EmploymentContributionsSchema,
          schema: ApiSchema.EmploymentContributions.EmploymentContributionResponseSchema,
          build: (parents: SelectEmployments[]) =>
            listChildren({
              parents,
              list:
                ({ id }) =>
                (query) =>
                  DbCollectionEmploymentContributions.create({
                    ...storeArgs,
                    foreignKeyId: id,
                  }).list(query),
            }),
        },
        {
          table: DbSchema.Payroll.IndividualContributionAmounts.IndividualContributionAmountsSchema,
          schema:
            ApiSchema.IndividualContributionAmounts.IndividualContributionAmountResponseSchema,
          build: (parents: SelectEmployments[]) =>
            listChildren({
              parents,
              list:
                ({ id }) =>
                (query) =>
                  DbCollectionIndividualContributionAmounts.create({
                    ...storeArgs,
                    foreignKeyId: id,
                  }).list({ ...query, filters: { includeEnded: true } }),
            }),
        },
        {
          table: DbSchema.Payroll.ExemptionWaivers.ExemptionWaiversSchema,
          schema: ApiSchema.ExemptionWaivers.ExemptionWaiverResponseSchema,
          build: (parents: SelectEmployments[]) =>
            listChildren({
              parents,
              list:
                ({ id }) =>
                (query) =>
                  DbCollectionExemptionWaivers.create({ ...storeArgs, foreignKeyId: id }).list(
                    query,
                  ),
            }),
        },
      ],
    },
    {
      collection: {
        table: DbSchema.Payroll.Batches.BatchesSchema,
        schema: ApiSchema.Batches.BatchResponseSchema,
        build: () => listAll({ list: (query) => DbCollectionBatches.create(args).list(query) }),
      },
    },
    {
      collection: {
        table: DbSchema.Payroll.BatchExchangeRates.BatchExchangeRatesSchema,
        schema: ExportsSchema.ExportBatchExchangeRatesSchema,
        build: () =>
          listAll({ list: (query) => DbCollectionBatchExchangeRates.create(args).list(query) }),
      },
    },
    {
      collection: {
        table: DbSchema.Payroll.BatchJournal.BatchJournalEntriesSchema,
        schema: ExportsSchema.ExportBatchJournalEntriesSchema,
        build: () =>
          listAll({ list: (query) => DbCollectionBatchJournal.create(args).list(query) }),
      },
    },
    {
      collection: {
        table: DbSchema.Payroll.Payslips.PayslipsSchema,
        schema: ApiSchema.PayslipSummaries.PayslipResponseSchema,
        build: () => listAll({ list: (query) => DbCollectionPayslips.create(args).list(query) }),
      },
      childCollections: [
        {
          table: DbSchema.Payroll.Payslips.PayslipLinesSchema,
          schema: ApiSchema.PayslipLines.PayslipLineResponseSchema,
          build: (parents: SelectPayslips[]) =>
            listChildren({
              parents,
              list:
                ({ id }) =>
                (query) =>
                  DbCollectionPayslipLines.create({ ...storeArgs, foreignKeyId: id }).list(query),
            }),
        },
      ],
    },
    {
      collection: {
        table: DbSchema.Payroll.Payslips.PayslipStatutoryContributionsSchema,
        schema: ApiSchema.PayslipStatutoryContributions.PayslipStatutoryContributionResponseSchema,
        build: () =>
          listAll({
            list: (query) => DbCollectionPayslipStatutoryContributions.create(args).list(query),
          }),
      },
    },
    {
      collection: {
        table: DbSchema.Payroll.Payslips.PayslipOrganizationContributionsSchema,
        schema:
          ApiSchema.PayslipOrganizationContributions.PayslipOrganizationContributionResponseSchema,
        build: () =>
          listAll({
            list: (query) => DbCollectionPayslipOrganizationContributions.create(args).list(query),
          }),
      },
    },
    {
      collection: {
        table: DbSchema.Payroll.Payslips.PayslipIndividualContributionsSchema,
        schema:
          ApiSchema.PayslipIndividualContributions.PayslipIndividualContributionResponseSchema,
        build: () =>
          listAll({
            list: (query) => DbCollectionPayslipIndividualContributions.create(args).list(query),
          }),
      },
    },
    {
      collection: {
        table: DbSchema.Payroll.Payslips.PayslipStatutoryAdminCostsSchema,
        schema: ApiSchema.PayslipStatutoryAdminCosts.PayslipStatutoryAdminCostResponseSchema,
        build: () =>
          listAll({
            list: (query) => DbCollectionPayslipStatutoryAdminCosts.create(args).list(query),
          }),
      },
    },
    {
      collection: {
        table: DbSchema.Payroll.PayslipJournal.PayslipJournalEntriesSchema,
        schema: ExportsSchema.ExportPayslipJournalEntriesSchema,
        build: () =>
          listAll({ list: (query) => DbCollectionPayslipJournal.create(args).list(query) }),
      },
    },
  ];
};
