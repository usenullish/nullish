import type { RecordsSchema } from "./_schemas";
import type { z } from "zod";

interface Records {
  Auth: {
    Users: {
      Select: z.infer<typeof RecordsSchema.Auth.UsersSchema.SelectUsersSchema>;
    };
    Sessions: {
      Select: z.infer<typeof RecordsSchema.Auth.SessionsSchema.SelectSessionsSchema>;
    };
    ApiKeys: {
      Select: z.infer<typeof RecordsSchema.Auth.ApiKeysSchema.SelectApiKeysSchema>;
    };
  };
  Core: {
    Organizations: {
      Select: z.infer<typeof RecordsSchema.Core.OrganizationsSchema.SelectOrganizationsSchema>;
      Insert: z.infer<typeof RecordsSchema.Core.OrganizationsSchema.InsertOrganizationsSchema>;
      Update: z.infer<typeof RecordsSchema.Core.OrganizationsSchema.UpdateOrganizationsSchema>;
      Filter: z.infer<typeof RecordsSchema.Core.OrganizationsSchema.FilterOrganizationsSchema>;
    };
    Memberships: {
      Select: z.infer<typeof RecordsSchema.Core.MembershipsSchema.SelectMembershipsSchema>;
      Insert: z.infer<typeof RecordsSchema.Core.MembershipsSchema.InsertMembershipsSchema>;
      Update: z.infer<typeof RecordsSchema.Core.MembershipsSchema.UpdateMembershipsSchema>;
    };
    Invitations: {
      Select: z.infer<typeof RecordsSchema.Core.InvitationsSchema.SelectInvitationsSchema>;
      Insert: z.infer<typeof RecordsSchema.Core.InvitationsSchema.InsertInvitationsSchema>;
    };
    VatSettings: {
      Select: z.infer<typeof RecordsSchema.Core.VatSchema.SelectVatSettingsSchema>;
      Insert: z.infer<typeof RecordsSchema.Core.VatSchema.InsertVatSettingsSchema>;
      Update: z.infer<typeof RecordsSchema.Core.VatSchema.UpdateVatSettingsSchema>;
    };
    VatMethods: {
      Select: z.infer<typeof RecordsSchema.Core.VatSchema.SelectVatMethodsSchema>;
      Insert: z.infer<typeof RecordsSchema.Core.VatSchema.InsertVatMethodsSchema>;
      Update: z.infer<typeof RecordsSchema.Core.VatSchema.UpdateVatMethodsSchema>;
    };
    VatRates: {
      Select: z.infer<typeof RecordsSchema.Core.VatSchema.SelectVatRatesSchema>;
      Insert: z.infer<typeof RecordsSchema.Core.VatSchema.InsertVatRatesSchema>;
      Update: z.infer<typeof RecordsSchema.Core.VatSchema.UpdateVatRatesSchema>;
      Filter: z.infer<typeof RecordsSchema.Core.VatSchema.FilterVatRatesSchema>;
    };
    VatPeriods: {
      Select: z.infer<typeof RecordsSchema.Core.VatSchema.SelectVatPeriodsSchema>;
      Insert: z.infer<typeof RecordsSchema.Core.VatSchema.InsertVatPeriodsSchema>;
      Update: z.infer<typeof RecordsSchema.Core.VatSchema.UpdateVatPeriodsSchema>;
      Filter: z.infer<typeof RecordsSchema.Core.VatSchema.FilterVatPeriodsSchema>;
    };
    Currencies: {
      Select: z.infer<typeof RecordsSchema.Core.CurrenciesSchema.SelectCurrenciesSchema>;
    };
    AccountingSettings: {
      Select: z.infer<typeof RecordsSchema.Core.AccountingSchema.SelectAccountingSettingsSchema>;
      Insert: z.infer<typeof RecordsSchema.Core.AccountingSchema.InsertAccountingSettingsSchema>;
      Update: z.infer<typeof RecordsSchema.Core.AccountingSchema.UpdateAccountingSettingsSchema>;
    };
    BillingSettings: {
      Select: z.infer<typeof RecordsSchema.Core.BillingSchema.SelectBillingSettingsSchema>;
      Insert: z.infer<typeof RecordsSchema.Core.BillingSchema.InsertBillingSettingsSchema>;
      Update: z.infer<typeof RecordsSchema.Core.BillingSchema.UpdateBillingSettingsSchema>;
    };
    PayrollSettings: {
      Select: z.infer<typeof RecordsSchema.Core.PayrollSchema.SelectPayrollSettingsSchema>;
      Insert: z.infer<typeof RecordsSchema.Core.PayrollSchema.InsertPayrollSettingsSchema>;
    };
    DocumentTemplates: {
      Select: z.infer<typeof RecordsSchema.Core.DocumentsSchema.SelectDocumentTemplatesSchema>;
      Insert: z.infer<typeof RecordsSchema.Core.DocumentsSchema.InsertDocumentTemplatesSchema>;
      Update: z.infer<typeof RecordsSchema.Core.DocumentsSchema.UpdateDocumentTemplatesSchema>;
      Filter: z.infer<typeof RecordsSchema.Core.DocumentsSchema.FilterDocumentTemplatesSchema>;
    };
    TemplateContents: {
      Select: z.infer<typeof RecordsSchema.Core.DocumentsSchema.SelectTemplateContentsSchema>;
      Insert: z.infer<typeof RecordsSchema.Core.DocumentsSchema.InsertTemplateContentsSchema>;
      Update: z.infer<typeof RecordsSchema.Core.DocumentsSchema.UpdateTemplateContentsSchema>;
      Filter: z.infer<typeof RecordsSchema.Core.DocumentsSchema.FilterTemplateContentsSchema>;
    };
    BankRelations: {
      Select: z.infer<typeof RecordsSchema.Core.BankSchema.SelectBankRelationsSchema>;
      Insert: z.infer<typeof RecordsSchema.Core.BankSchema.InsertBankRelationsSchema>;
      Update: z.infer<typeof RecordsSchema.Core.BankSchema.UpdateBankRelationsSchema>;
    };
    OrganizationContacts: {
      Select: z.infer<
        typeof RecordsSchema.Core.OrganizationContactsSchema.SelectOrganizationContactsSchema
      >;
      Insert: z.infer<
        typeof RecordsSchema.Core.OrganizationContactsSchema.InsertOrganizationContactsSchema
      >;
      Update: z.infer<
        typeof RecordsSchema.Core.OrganizationContactsSchema.UpdateOrganizationContactsSchema
      >;
      Filter: z.infer<
        typeof RecordsSchema.Core.OrganizationContactsSchema.FilterOrganizationContactsSchema
      >;
    };
  };
  Ledger: {
    Periods: {
      Select: z.infer<typeof RecordsSchema.Ledger.PeriodsSchema.SelectPeriodsSchema>;
      Insert: z.infer<typeof RecordsSchema.Ledger.PeriodsSchema.InsertPeriodsSchema>;
      Update: z.infer<typeof RecordsSchema.Ledger.PeriodsSchema.UpdatePeriodsSchema>;
      Filter: z.infer<typeof RecordsSchema.Ledger.PeriodsSchema.FilterPeriodsSchema>;
    };
    Accounts: {
      Select: z.infer<typeof RecordsSchema.Ledger.AccountsSchema.SelectAccountsSchema>;
      Insert: z.infer<typeof RecordsSchema.Ledger.AccountsSchema.InsertAccountsSchema>;
      Update: z.infer<typeof RecordsSchema.Ledger.AccountsSchema.UpdateAccountsSchema>;
      Filter: z.infer<typeof RecordsSchema.Ledger.AccountsSchema.FilterAccountsSchema>;
    };
    SystemAccounts: {
      Select: z.infer<typeof RecordsSchema.Ledger.SystemAccountsSchema.SelectSystemAccountsSchema>;
      Insert: z.infer<typeof RecordsSchema.Ledger.SystemAccountsSchema.InsertSystemAccountsSchema>;
      Update: z.infer<typeof RecordsSchema.Ledger.SystemAccountsSchema.UpdateSystemAccountsSchema>;
      Filter: z.infer<typeof RecordsSchema.Ledger.SystemAccountsSchema.FilterSystemAccountsSchema>;
    };
    JournalEntries: {
      Select: z.infer<typeof RecordsSchema.Ledger.JournalEntriesSchema.SelectJournalEntriesSchema>;
      Insert: z.infer<typeof RecordsSchema.Ledger.JournalEntriesSchema.InsertJournalEntriesSchema>;
      Update: z.infer<typeof RecordsSchema.Ledger.JournalEntriesSchema.UpdateJournalEntriesSchema>;
    };
    Postings: {
      Select: z.infer<typeof RecordsSchema.Ledger.PostingsSchema.SelectPostingsSchema>;
      Insert: z.infer<typeof RecordsSchema.Ledger.PostingsSchema.InsertPostingsSchema>;
      Update: z.infer<typeof RecordsSchema.Ledger.PostingsSchema.UpdatePostingsSchema>;
    };
    PeriodJournal: {
      Select: z.infer<
        typeof RecordsSchema.Ledger.PeriodJournalSchema.SelectPeriodJournalEntriesSchema
      >;
      Insert: z.infer<
        typeof RecordsSchema.Ledger.PeriodJournalSchema.InsertPeriodJournalEntriesSchema
      >;
    };
    PostingManualVatPostings: {
      Select: z.infer<
        typeof RecordsSchema.Ledger.PostingManualVatPostingsSchema.SelectPostingManualVatPostingsSchema
      >;
      Insert: z.infer<
        typeof RecordsSchema.Ledger.PostingManualVatPostingsSchema.InsertPostingManualVatPostingsSchema
      >;
    };
  };
  Billing: {
    Clients: {
      Select: z.infer<typeof RecordsSchema.Billing.ClientsSchema.SelectClientsSchema>;
      Insert: z.infer<typeof RecordsSchema.Billing.ClientsSchema.InsertClientsSchema>;
      Update: z.infer<typeof RecordsSchema.Billing.ClientsSchema.UpdateClientsSchema>;
      Filter: z.infer<typeof RecordsSchema.Billing.ClientsSchema.FilterClientsSchema>;
    };
    Contacts: {
      Select: z.infer<typeof RecordsSchema.Billing.ClientsSchema.SelectContactsSchema>;
      Insert: z.infer<typeof RecordsSchema.Billing.ClientsSchema.InsertContactsSchema>;
      Update: z.infer<typeof RecordsSchema.Billing.ClientsSchema.UpdateContactsSchema>;
      Filter: z.infer<typeof RecordsSchema.Billing.ClientsSchema.FilterContactsSchema>;
    };
    ClientBillingSettings: {
      Select: z.infer<
        typeof RecordsSchema.Billing.ClientBillingSchema.SelectClientBillingSettingsSchema
      >;
      Insert: z.infer<
        typeof RecordsSchema.Billing.ClientBillingSchema.InsertClientBillingSettingsSchema
      >;
      Update: z.infer<
        typeof RecordsSchema.Billing.ClientBillingSchema.UpdateClientBillingSettingsSchema
      >;
    };
    Invoices: {
      Select: z.infer<typeof RecordsSchema.Billing.InvoicesSchema.SelectInvoicesSchema>;
      Insert: z.infer<typeof RecordsSchema.Billing.InvoicesSchema.InsertInvoicesSchema>;
      Update: z.infer<typeof RecordsSchema.Billing.InvoicesSchema.UpdateInvoicesSchema>;
      Filter: z.infer<typeof RecordsSchema.Billing.InvoicesSchema.FilterInvoicesSchema>;
    };
    Lines: {
      Select: z.infer<typeof RecordsSchema.Billing.InvoicesSchema.SelectLinesSchema>;
      Insert: z.infer<typeof RecordsSchema.Billing.InvoicesSchema.InsertLinesSchema>;
      Filter: z.infer<typeof RecordsSchema.Billing.InvoicesSchema.FilterLinesSchema>;
    };
    InvoiceJournal: {
      Select: z.infer<
        typeof RecordsSchema.Billing.InvoiceJournalSchema.SelectInvoiceJournalEntriesSchema
      >;
      Insert: z.infer<
        typeof RecordsSchema.Billing.InvoiceJournalSchema.InsertInvoiceJournalEntriesSchema
      >;
    };
  };
  Banking: {
    Statements: {
      Select: z.infer<typeof RecordsSchema.Banking.StatementsSchema.SelectStatementsSchema>;
      Insert: z.infer<typeof RecordsSchema.Banking.StatementsSchema.InsertStatementsSchema>;
    };
    Movements: {
      Select: z.infer<typeof RecordsSchema.Banking.MovementsSchema.SelectMovementsSchema>;
      Insert: z.infer<typeof RecordsSchema.Banking.MovementsSchema.InsertMovementsSchema>;
      Update: z.infer<typeof RecordsSchema.Banking.MovementsSchema.UpdateMovementsSchema>;
      Filter: z.infer<typeof RecordsSchema.Banking.MovementsSchema.FilterMovementsSchema>;
    };
    MovementJournal: {
      Select: z.infer<
        typeof RecordsSchema.Banking.MovementJournalSchema.SelectMovementJournalEntriesSchema
      >;
      Insert: z.infer<
        typeof RecordsSchema.Banking.MovementJournalSchema.InsertMovementJournalEntriesSchema
      >;
    };
  };
  Chat: {
    Conversations: {
      Select: z.infer<typeof RecordsSchema.Chat.ConversationsSchema.SelectConversationsSchema>;
      Insert: z.infer<typeof RecordsSchema.Chat.ConversationsSchema.InsertConversationsSchema>;
      Update: z.infer<typeof RecordsSchema.Chat.ConversationsSchema.UpdateConversationsSchema>;
    };
    Messages: {
      Select: z.infer<typeof RecordsSchema.Chat.MessagesSchema.SelectMessagesSchema>;
      Insert: z.infer<typeof RecordsSchema.Chat.MessagesSchema.InsertMessagesSchema>;
      Filter: z.infer<typeof RecordsSchema.Chat.MessagesSchema.FilterMessagesSchema>;
    };
    Approvals: {
      Select: z.infer<typeof RecordsSchema.Chat.ApprovalsSchema.SelectApprovalsSchema>;
      Update: z.infer<typeof RecordsSchema.Chat.ApprovalsSchema.UpdateApprovalsSchema>;
    };
  };
  Migration: {
    Migrations: {
      Select: z.infer<typeof RecordsSchema.Migration.MigrationsSchema.SelectMigrationsSchema>;
      Insert: z.infer<typeof RecordsSchema.Migration.MigrationsSchema.InsertMigrationsSchema>;
      Update: z.infer<typeof RecordsSchema.Migration.MigrationsSchema.UpdateMigrationsSchema>;
    };
    Datasets: {
      Select: z.infer<typeof RecordsSchema.Migration.DatasetsSchema.SelectDatasetsSchema>;
      Insert: z.infer<typeof RecordsSchema.Migration.DatasetsSchema.InsertDatasetsSchema>;
      Update: z.infer<typeof RecordsSchema.Migration.DatasetsSchema.UpdateDatasetsSchema>;
    };
  };
  Metering: {
    LlmUsages: {
      Select: z.infer<typeof RecordsSchema.Metering.LlmUsagesSchema.SelectLlmUsagesSchema>;
      Insert: z.infer<typeof RecordsSchema.Metering.LlmUsagesSchema.InsertLlmUsagesSchema>;
    };
    LlmReservations: {
      Select: z.infer<
        typeof RecordsSchema.Metering.LlmReservationsSchema.SelectLlmReservationsSchema
      >;
      Insert: z.infer<
        typeof RecordsSchema.Metering.LlmReservationsSchema.InsertLlmReservationsSchema
      >;
    };
  };
  Subscription: {
    PlanRules: {
      Select: z.infer<typeof RecordsSchema.Subscription.PlanRulesSchema.SelectPlanRulesSchema>;
      Insert: z.infer<typeof RecordsSchema.Subscription.PlanRulesSchema.InsertPlanRulesSchema>;
    };
    Plans: {
      Select: z.infer<typeof RecordsSchema.Subscription.PlansSchema.SelectPlansSchema>;
      Insert: z.infer<typeof RecordsSchema.Subscription.PlansSchema.InsertPlansSchema>;
      Update: z.infer<typeof RecordsSchema.Subscription.PlansSchema.UpdatePlansSchema>;
    };
    ExternalProducts: {
      Select: z.infer<
        typeof RecordsSchema.Subscription.ExternalProductsSchema.SelectExternalProductsSchema
      >;
      Insert: z.infer<
        typeof RecordsSchema.Subscription.ExternalProductsSchema.InsertExternalProductsSchema
      >;
    };
    CustomProducts: {
      Select: z.infer<
        typeof RecordsSchema.Subscription.CustomProductsSchema.SelectCustomProductsSchema
      >;
      Insert: z.infer<
        typeof RecordsSchema.Subscription.CustomProductsSchema.InsertCustomProductsSchema
      >;
    };
    CustomPrices: {
      Select: z.infer<
        typeof RecordsSchema.Subscription.CustomPricesSchema.SelectCustomPricesSchema
      >;
      Insert: z.infer<
        typeof RecordsSchema.Subscription.CustomPricesSchema.InsertCustomPricesSchema
      >;
    };
    SubscriptionSettings: {
      Select: z.infer<
        typeof RecordsSchema.Subscription.SubscriptionSettingsSchema.SelectSubscriptionSettingsSchema
      >;
      Update: z.infer<
        typeof RecordsSchema.Subscription.SubscriptionSettingsSchema.UpdateSubscriptionSettingsSchema
      >;
    };
    Subscriptions: {
      Select: z.infer<
        typeof RecordsSchema.Subscription.SubscriptionsSchema.SelectSubscriptionsSchema
      >;
    };
    SubscriptionReferences: {
      Select: z.infer<
        typeof RecordsSchema.Subscription.SubscriptionReferencesSchema.SelectSubscriptionReferencesSchema
      >;
    };
    SubscriptionTaxRates: {
      Select: z.infer<
        typeof RecordsSchema.Subscription.SubscriptionTaxRatesSchema.SelectSubscriptionTaxRatesSchema
      >;
      Insert: z.infer<
        typeof RecordsSchema.Subscription.SubscriptionTaxRatesSchema.InsertSubscriptionTaxRatesSchema
      >;
      Update: z.infer<
        typeof RecordsSchema.Subscription.SubscriptionTaxRatesSchema.UpdateSubscriptionTaxRatesSchema
      >;
    };
  };
  Instance: {
    InstanceRules: {
      Select: z.infer<typeof RecordsSchema.Instance.InstanceRulesSchema.SelectInstanceRulesSchema>;
      Insert: z.infer<typeof RecordsSchema.Instance.InstanceRulesSchema.InsertInstanceRulesSchema>;
    };
  };
  Payroll: {
    Employees: {
      Select: z.infer<typeof RecordsSchema.Payroll.EmployeesSchema.SelectEmployeesSchema>;
      Insert: z.infer<typeof RecordsSchema.Payroll.EmployeesSchema.InsertEmployeesSchema>;
      Update: z.infer<typeof RecordsSchema.Payroll.EmployeesSchema.UpdateEmployeesSchema>;
      Filter: z.infer<typeof RecordsSchema.Payroll.EmployeesSchema.FilterEmployeesSchema>;
    };
    WorkingSchedules: {
      Select: z.infer<
        typeof RecordsSchema.Payroll.WorkingSchedulesSchema.SelectWorkingSchedulesSchema
      >;
      Insert: z.infer<
        typeof RecordsSchema.Payroll.WorkingSchedulesSchema.InsertWorkingSchedulesSchema
      >;
      Update: z.infer<
        typeof RecordsSchema.Payroll.WorkingSchedulesSchema.UpdateWorkingSchedulesSchema
      >;
    };
    Employments: {
      Select: z.infer<typeof RecordsSchema.Payroll.EmploymentsSchema.SelectEmploymentsSchema>;
      Insert: z.infer<typeof RecordsSchema.Payroll.EmploymentsSchema.InsertEmploymentsSchema>;
      Update: z.infer<typeof RecordsSchema.Payroll.EmploymentsSchema.UpdateEmploymentsSchema>;
      Filter: z.infer<typeof RecordsSchema.Payroll.EmploymentsSchema.FilterEmploymentsSchema>;
    };
    Positions: {
      Select: z.infer<typeof RecordsSchema.Payroll.EmploymentsSchema.SelectPositionsSchema>;
      Insert: z.infer<typeof RecordsSchema.Payroll.EmploymentsSchema.InsertPositionsSchema>;
      Update: z.infer<typeof RecordsSchema.Payroll.EmploymentsSchema.UpdatePositionsSchema>;
      Filter: z.infer<typeof RecordsSchema.Payroll.EmploymentsSchema.FilterPositionsSchema>;
    };
    Wages: {
      Select: z.infer<typeof RecordsSchema.Payroll.WagesSchema.SelectWagesSchema>;
      Insert: z.infer<typeof RecordsSchema.Payroll.WagesSchema.InsertWagesSchema>;
      Update: z.infer<typeof RecordsSchema.Payroll.WagesSchema.UpdateWagesSchema>;
      Filter: z.infer<typeof RecordsSchema.Payroll.WagesSchema.FilterWagesSchema>;
    };
    Batches: {
      Select: z.infer<typeof RecordsSchema.Payroll.BatchesSchema.SelectBatchesSchema>;
      Insert: z.infer<typeof RecordsSchema.Payroll.BatchesSchema.InsertBatchesSchema>;
      Update: z.infer<typeof RecordsSchema.Payroll.BatchesSchema.UpdateBatchesSchema>;
    };
    BatchExchangeRates: {
      Select: z.infer<
        typeof RecordsSchema.Payroll.BatchExchangeRatesSchema.SelectBatchExchangeRatesSchema
      >;
      Insert: z.infer<
        typeof RecordsSchema.Payroll.BatchExchangeRatesSchema.InsertBatchExchangeRatesSchema
      >;
    };
    Payslips: {
      Select: z.infer<typeof RecordsSchema.Payroll.PayslipsSchema.SelectPayslipsSchema>;
      Insert: z.infer<typeof RecordsSchema.Payroll.PayslipsSchema.InsertPayslipsSchema>;
      Update: z.infer<typeof RecordsSchema.Payroll.PayslipsSchema.UpdatePayslipsSchema>;
    };
    PayslipAggregates: {
      Select: z.infer<
        typeof RecordsSchema.Payroll.PayslipAggregatesSchema.SelectPayslipAggregatesSchema
      >;
    };
    EmploymentAggregates: {
      Select: z.infer<
        typeof RecordsSchema.Payroll.EmploymentAggregatesSchema.SelectEmploymentAggregatesSchema
      >;
    };
    BatchJournal: {
      Select: z.infer<
        typeof RecordsSchema.Payroll.BatchJournalSchema.SelectBatchJournalEntriesSchema
      >;
      Insert: z.infer<
        typeof RecordsSchema.Payroll.BatchJournalSchema.InsertBatchJournalEntriesSchema
      >;
    };
    PayslipJournal: {
      Select: z.infer<
        typeof RecordsSchema.Payroll.PayslipJournalSchema.SelectPayslipJournalEntriesSchema
      >;
      Insert: z.infer<
        typeof RecordsSchema.Payroll.PayslipJournalSchema.InsertPayslipJournalEntriesSchema
      >;
    };
    PayslipLines: {
      Select: z.infer<typeof RecordsSchema.Payroll.PayslipsSchema.SelectPayslipLinesSchema>;
      Insert: z.infer<typeof RecordsSchema.Payroll.PayslipsSchema.InsertPayslipLinesSchema>;
    };
    PayslipStatutoryContributions: {
      Select: z.infer<
        typeof RecordsSchema.Payroll.PayslipsSchema.SelectPayslipStatutoryContributionsSchema
      >;
      Insert: z.infer<
        typeof RecordsSchema.Payroll.PayslipsSchema.InsertPayslipStatutoryContributionsSchema
      >;
      Update: z.infer<
        typeof RecordsSchema.Payroll.PayslipsSchema.UpdatePayslipStatutoryContributionsSchema
      >;
    };
    PayslipOrganizationContributions: {
      Select: z.infer<
        typeof RecordsSchema.Payroll.PayslipsSchema.SelectPayslipOrganizationContributionsSchema
      >;
      Insert: z.infer<
        typeof RecordsSchema.Payroll.PayslipsSchema.InsertPayslipOrganizationContributionsSchema
      >;
      Update: z.infer<
        typeof RecordsSchema.Payroll.PayslipsSchema.UpdatePayslipOrganizationContributionsSchema
      >;
    };
    PayslipIndividualContributions: {
      Select: z.infer<
        typeof RecordsSchema.Payroll.PayslipsSchema.SelectPayslipIndividualContributionsSchema
      >;
      Insert: z.infer<
        typeof RecordsSchema.Payroll.PayslipsSchema.InsertPayslipIndividualContributionsSchema
      >;
      Update: z.infer<
        typeof RecordsSchema.Payroll.PayslipsSchema.UpdatePayslipIndividualContributionsSchema
      >;
    };
    PayslipStatutoryAdminCosts: {
      Select: z.infer<
        typeof RecordsSchema.Payroll.PayslipsSchema.SelectPayslipStatutoryAdminCostsSchema
      >;
      Insert: z.infer<
        typeof RecordsSchema.Payroll.PayslipsSchema.InsertPayslipStatutoryAdminCostsSchema
      >;
      Update: z.infer<
        typeof RecordsSchema.Payroll.PayslipsSchema.UpdatePayslipStatutoryAdminCostsSchema
      >;
    };
    EmploymentContributions: {
      Select: z.infer<
        typeof RecordsSchema.Payroll.EmploymentContributionsSchema.SelectEmploymentContributionsSchema
      >;
      Insert: z.infer<
        typeof RecordsSchema.Payroll.EmploymentContributionsSchema.InsertEmploymentContributionsSchema
      >;
    };
    StatutoryAges: {
      Select: z.infer<typeof RecordsSchema.Payroll.StatutoryAgesSchema.SelectStatutoryAgesSchema>;
    };
    SalaryCertificates: {
      Select: z.infer<
        typeof RecordsSchema.Payroll.SalaryCertificatesSchema.SelectSalaryCertificatesSchema
      >;
      Insert: z.infer<
        typeof RecordsSchema.Payroll.SalaryCertificatesSchema.InsertSalaryCertificatesSchema
      >;
      Update: z.infer<
        typeof RecordsSchema.Payroll.SalaryCertificatesSchema.UpdateSalaryCertificatesSchema
      >;
    };
    SalaryCertificateAttributes: {
      Select: z.infer<
        typeof RecordsSchema.Payroll.SalaryCertificatesSchema.SelectSalaryCertificateAttributesSchema
      >;
      Insert: z.infer<
        typeof RecordsSchema.Payroll.SalaryCertificatesSchema.InsertSalaryCertificateAttributesSchema
      >;
      Update: z.infer<
        typeof RecordsSchema.Payroll.SalaryCertificatesSchema.UpdateSalaryCertificateAttributesSchema
      >;
    };
    ExemptionWaivers: {
      Select: z.infer<
        typeof RecordsSchema.Payroll.ExemptionWaiversSchema.SelectExemptionWaiversSchema
      >;
      Insert: z.infer<
        typeof RecordsSchema.Payroll.ExemptionWaiversSchema.InsertExemptionWaiversSchema
      >;
      Update: z.infer<
        typeof RecordsSchema.Payroll.ExemptionWaiversSchema.UpdateExemptionWaiversSchema
      >;
    };
    IndividualContributionAmounts: {
      Select: z.infer<
        typeof RecordsSchema.Payroll.IndividualContributionAmountsSchema.SelectIndividualContributionAmountsSchema
      >;
      Insert: z.infer<
        typeof RecordsSchema.Payroll.IndividualContributionAmountsSchema.InsertIndividualContributionAmountsSchema
      >;
      Update: z.infer<
        typeof RecordsSchema.Payroll.IndividualContributionAmountsSchema.UpdateIndividualContributionAmountsSchema
      >;
      Filter: z.infer<
        typeof RecordsSchema.Payroll.IndividualContributionAmountsSchema.FilterIndividualContributionAmountsSchema
      >;
    };
    EmployeeBankRelations: {
      Select: z.infer<
        typeof RecordsSchema.Payroll.EmployeeBankRelationsSchema.SelectEmployeeBankRelationsSchema
      >;
      Insert: z.infer<
        typeof RecordsSchema.Payroll.EmployeeBankRelationsSchema.InsertEmployeeBankRelationsSchema
      >;
      Update: z.infer<
        typeof RecordsSchema.Payroll.EmployeeBankRelationsSchema.UpdateEmployeeBankRelationsSchema
      >;
      Filter: z.infer<
        typeof RecordsSchema.Payroll.EmployeeBankRelationsSchema.FilterEmployeeBankRelationsSchema
      >;
    };
    WageTypes: {
      Select: z.infer<typeof RecordsSchema.Payroll.WageTypesSchema.SelectWageTypesSchema>;
      Insert: z.infer<typeof RecordsSchema.Payroll.WageTypesSchema.InsertWageTypesSchema>;
      Update: z.infer<typeof RecordsSchema.Payroll.WageTypesSchema.UpdateWageTypesSchema>;
    };
    WageTypeContributions: {
      Select: z.infer<
        typeof RecordsSchema.Payroll.WageTypesSchema.SelectWageTypeContributionsSchema
      >;
    };
    SystemWageTypes: {
      Select: z.infer<typeof RecordsSchema.Payroll.WageTypesSchema.SelectSystemWageTypesSchema>;
    };
    StatutoryContributionRates: {
      Select: z.infer<
        typeof RecordsSchema.Payroll.ContributionRatesSchema.SelectStatutoryContributionRatesSchema
      >;
    };
    OrganizationContributionRates: {
      Select: z.infer<
        typeof RecordsSchema.Payroll.ContributionRatesSchema.SelectOrganizationContributionRatesSchema
      >;
      Insert: z.infer<
        typeof RecordsSchema.Payroll.ContributionRatesSchema.InsertOrganizationContributionRatesSchema
      >;
      Update: z.infer<
        typeof RecordsSchema.Payroll.ContributionRatesSchema.UpdateOrganizationContributionRatesSchema
      >;
    };
    StatutoryAdminCostRates: {
      Select: z.infer<
        typeof RecordsSchema.Payroll.StatutoryAdminCostRatesSchema.SelectStatutoryAdminCostRatesSchema
      >;
      Insert: z.infer<
        typeof RecordsSchema.Payroll.StatutoryAdminCostRatesSchema.InsertStatutoryAdminCostRatesSchema
      >;
      Update: z.infer<
        typeof RecordsSchema.Payroll.StatutoryAdminCostRatesSchema.UpdateStatutoryAdminCostRatesSchema
      >;
    };
  };
}

export type { Records };
