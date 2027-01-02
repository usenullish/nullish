import type { DbSchema } from "./_schemas";
import type { DbView } from "./_views";

interface Db {
  Auth: {
    Users: typeof DbSchema.Auth.Auth.users;
  };
  Core: {
    Organizations: typeof DbSchema.Core.Organizations.OrganizationsSchema;
    Memberships: typeof DbSchema.Core.Memberships.MembershipsSchema;
    Invitations: typeof DbSchema.Core.Invitations.InvitationsSchema;
    VatSettings: typeof DbSchema.Core.Vat.VatSettingsSchema;
    VatMethods: typeof DbSchema.Core.Vat.VatMethodsSchema;
    VatRates: typeof DbSchema.Core.Vat.VatRatesSchema;
    VatPeriods: typeof DbSchema.Core.Vat.VatPeriodsSchema;
    Currencies: typeof DbSchema.Core.Currencies.CurrenciesSchema;
    AccountingSettings: typeof DbSchema.Core.Accounting.AccountingSettingsSchema;
    BankRelations: typeof DbSchema.Core.Bank.BankRelationsSchema;
    BillingSettings: typeof DbSchema.Core.Billing.BillingSettingsSchema;
    PayrollSettings: typeof DbSchema.Core.Payroll.PayrollSettingsSchema;
    DocumentTemplates: typeof DbSchema.Core.Documents.DocumentTemplatesSchema;
    TemplateContents: typeof DbSchema.Core.Documents.TemplateContentsSchema;
    Contacts: typeof DbSchema.Core.Contacts.OrganizationContactsSchema;
    OrganizationMembers: typeof DbView.Core.OrganizationMembers.OrganizationMembersView;
  };
  Ledger: {
    Periods: typeof DbSchema.Ledger.Periods.PeriodsSchema;
    Accounts: typeof DbSchema.Ledger.Accounts.AccountsSchema;
    SystemAccounts: typeof DbSchema.Ledger.SystemAccounts.SystemAccountsSchema;
    PeriodJournal: typeof DbSchema.Ledger.PeriodJournal.PeriodJournalEntriesSchema;
    PostingManualVatPostings: typeof DbSchema.Ledger.PostingManualVatPostings.PostingManualVatPostingsSchema;
    AccountBalances: typeof DbView.Ledger.AccountBalances.AccountBalancesView;
    BalanceSheet: typeof DbView.Ledger.BalanceSheet.BalanceSheetView;
    IncomeStatement: typeof DbView.Ledger.IncomeStatement.IncomeStatementView;
  };
  Billing: {
    Clients: typeof DbSchema.Billing.Clients.ClientsSchema;
    Contacts: typeof DbSchema.Billing.Clients.ContactsSchema;
    ClientBillingSettings: typeof DbSchema.Billing.ClientBilling.ClientBillingSettingsSchema;
    Invoices: typeof DbSchema.Billing.Invoices.InvoicesSchema;
    Lines: typeof DbSchema.Billing.Invoices.LinesSchema;
    InvoiceJournal: typeof DbSchema.Billing.InvoiceJournal.InvoiceJournalEntriesSchema;
  };
  Banking: {
    Statements: typeof DbSchema.Banking.Statements.StatementsSchema;
    Movements: typeof DbSchema.Banking.Movements.MovementsSchema;
    MovementJournal: typeof DbSchema.Banking.MovementJournal.MovementJournalEntriesSchema;
  };
  Payroll: {
    Employees: typeof DbSchema.Payroll.Employees.EmployeesSchema;
    BankRelations: typeof DbSchema.Payroll.BankRelations.EmployeeBankRelationsSchema;
    Employments: typeof DbSchema.Payroll.Employments.EmploymentsSchema;
    WorkingSchedules: typeof DbSchema.Payroll.WorkingSchedules.WorkingSchedulesSchema;
    Positions: typeof DbSchema.Payroll.Employments.PositionsSchema;
    Wages: typeof DbSchema.Payroll.Wages.WagesSchema;
    EmploymentContributions: typeof DbSchema.Payroll.EmploymentContributions.EmploymentContributionsSchema;
    ExemptionWaivers: typeof DbSchema.Payroll.ExemptionWaivers.ExemptionWaiversSchema;
    SalaryCertificates: typeof DbSchema.Payroll.SalaryCertificates.SalaryCertificatesSchema;
    SalaryCertificateAttributes: typeof DbSchema.Payroll.SalaryCertificates.SalaryCertificateAttributesSchema;
    StatutoryAges: typeof DbSchema.Payroll.StatutoryAges.StatutoryAgesSchema;
    StatutoryAdminCostRates: typeof DbSchema.Payroll.StatutoryAdminCostRates.StatutoryAdminCostRatesSchema;
    IndividualContributionAmounts: typeof DbSchema.Payroll.IndividualContributionAmounts.IndividualContributionAmountsSchema;
    OrganizationContributionRates: typeof DbSchema.Payroll.OrganizationContributionRates.OrganizationContributionRatesSchema;
    StatutoryContributionRates: typeof DbSchema.Payroll.StatutoryContributionRates.StatutoryContributionRatesSchema;
    Batches: typeof DbSchema.Payroll.Batches.BatchesSchema;
    BatchExchangeRates: typeof DbSchema.Payroll.BatchExchangeRates.BatchExchangeRatesSchema;
    BatchJournal: typeof DbSchema.Payroll.BatchJournal.BatchJournalEntriesSchema;
    Payslips: typeof DbSchema.Payroll.Payslips.PayslipsSchema;
    PayslipJournal: typeof DbSchema.Payroll.PayslipJournal.PayslipJournalEntriesSchema;
    PayslipLines: typeof DbSchema.Payroll.Payslips.PayslipLinesSchema;
    PayslipStatutoryContributions: typeof DbSchema.Payroll.Payslips.PayslipStatutoryContributionsSchema;
    PayslipOrganizationContributions: typeof DbSchema.Payroll.Payslips.PayslipOrganizationContributionsSchema;
    PayslipIndividualContributions: typeof DbSchema.Payroll.Payslips.PayslipIndividualContributionsSchema;
    PayslipStatutoryAdminCosts: typeof DbSchema.Payroll.Payslips.PayslipStatutoryAdminCostsSchema;
    EmployeeAges: typeof DbView.Payroll.EmployeeAges.EmployeeAgesView;
    PayslipStatutoryScope: typeof DbView.Payroll.PayslipStatutoryScope.PayslipStatutoryScopeView;
    PayslipContributions: typeof DbView.Payroll.PayslipContributions.PayslipContributionsView;
    PayslipLinesContributions: typeof DbView.Payroll.PayslipLinesContributions.PayslipLinesContributionsView;
    SalaryCertificateBoxes: typeof DbView.Payroll.SalaryCertificateBoxes.SalaryCertificateBoxesView;
  };
  Metering: {
    LlmUsages: typeof DbSchema.Metering.LlmUsages.LlmUsagesSchema;
    LlmReservations: typeof DbSchema.Metering.LlmReservations.LlmReservationsSchema;
  };
  Chat: {
    Conversations: typeof DbSchema.Chat.Conversations.ConversationsSchema;
    Messages: typeof DbSchema.Chat.Messages.MessagesSchema;
    Approvals: typeof DbSchema.Chat.Approvals.ApprovalsSchema;
  };
  Migration: {
    Migrations: typeof DbSchema.Migration.Migrations.MigrationsSchema;
    Datasets: typeof DbSchema.Migration.Datasets.DatasetsSchema;
  };
  Subscription: {
    PlanRules: typeof DbSchema.Subscription.PlanRules.PlanRulesSchema;
    Plans: typeof DbSchema.Subscription.Plans.PlansSchema;
    ExternalProducts: typeof DbSchema.Subscription.ExternalProducts.ExternalProductsSchema;
    CustomProducts: typeof DbSchema.Subscription.CustomProducts.CustomProductsSchema;
    CustomPrices: typeof DbSchema.Subscription.CustomPrices.CustomPricesSchema;
    SubscriptionSettings: typeof DbSchema.Subscription.SubscriptionSettings.SubscriptionSettingsSchema;
    Subscriptions: typeof DbSchema.Subscription.Subscriptions.SubscriptionsSchema;
    SubscriptionReferences: typeof DbSchema.Subscription.SubscriptionReferences.SubscriptionReferencesSchema;
    SubscriptionTaxRates: typeof DbSchema.Subscription.SubscriptionTaxRates.SubscriptionTaxRatesSchema;
  };
  Instance: {
    InstanceRules: typeof DbSchema.Instance.InstanceRules.InstanceRulesSchema;
  };
}

export type { Db };
