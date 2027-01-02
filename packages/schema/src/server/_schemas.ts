import * as OrganizationsSchema from "./api/organizations";
import * as OrganizationsDeleteSchema from "./api/organizations+delete";
import * as OrganizationsEventsSchema from "./api/organizations+events";
import * as PeriodsSchema from "./api/periods";
import * as PeriodsCloseSchema from "./api/periods+close";
import * as PositionsChangeSchema from "./api/positions+change";
import * as WagesChangeSchema from "./api/wages+change";
import * as IndividualContributionAmountsChangeSchema from "./api/individual-contribution-amounts+change";
import * as CurrenciesSchema from "./api/currencies";
import * as AccountsSchema from "./api/accounts";
import * as SystemAccountsSchema from "./api/accounts-system";
import * as JournalSchema from "./api/journal";
import * as JournalSummariesSchema from "./api/journal-summaries";
import * as AuthSchema from "./api/auth";
import * as ClientsSchema from "./api/clients";
import * as ContactsSchema from "./api/clients+contacts";
import * as OrganizationContactsSchema from "./api/organizations+contacts";
import * as ClientBillingSettingsSchema from "./api/clients+billing+settings";
import * as InvoicesSchema from "./api/invoices";
import * as ClientSummariesSchema from "./api/client-summaries";
import * as InvoiceSummariesSchema from "./api/invoice-summaries";
import * as InvoicesOpenSchema from "./api/invoices+open";
import * as InvoicesPaySchema from "./api/invoices+pay";
import * as InvoicesPdfSchema from "./api/invoices+pdf+generate";
import * as InvoicesCopySchema from "./api/invoices+copy";
import * as InvoicesVoidSchema from "./api/invoices+void";
import * as InvoicesUncollectibleSchema from "./api/invoices+uncollectible";
import * as LinesSchema from "./api/invoices+lines";
import * as LineSummariesSchema from "./api/invoices+line-summaries";
import * as VatSettingsSchema from "./api/vat+settings";
import * as VatMethodsSchema from "./api/vat+methods";
import * as VatRatesSchema from "./api/vat+rates";
import * as VatPeriodsSchema from "./api/vat+periods";
import * as ContributionRateSummariesSchema from "./api/contribution-rate-summaries";
import * as OrganizationContributionRatesSchema from "./api/organization-contribution-rates";
import * as StatutoryAdminCostRatesSchema from "./api/statutory-admin-cost-rates";
import * as WorkingSchedulesSchema from "./api/working-schedules";
import * as BatchesSchema from "./api/batches";
import * as BatchesDraftsSchema from "./api/batches+drafts";
import * as BatchesIssueSchema from "./api/batches+issue";
import * as BatchesPaySchema from "./api/batches+pay";
import * as BatchesPdfSchema from "./api/batches+pdf";
import * as BatchesCarryOverSchema from "./api/batches+carry-over";
import * as SalaryCertificatesIssueJobsSchema from "./api/organizations+payroll+salary-certificates+issue";
import * as SalaryCertificatesPdfSchema from "./api/organizations+payroll+salary-certificates+pdf";
import * as BatchSummariesSchema from "./api/batch-summaries";
import * as PayslipSummariesSchema from "./api/payslip-summaries";
import * as PayslipLinesSchema from "./api/payslips+lines";
import * as PayslipsPaySchema from "./api/payslips+pay";
import * as PayslipLineContributionSummariesSchema from "./api/payslips+line-contribution-summaries";
import * as PayslipStatutoryContributionsSchema from "./api/payslip-statutory-contributions";
import * as PayslipOrganizationContributionsSchema from "./api/payslip-organization-contributions";
import * as PayslipIndividualContributionsSchema from "./api/payslip-individual-contributions";
import * as PayslipStatutoryAdminCostsSchema from "./api/payslip-statutory-admin-costs";
import * as WageTypeSummariesSchema from "./api/wage-type-summaries";
import * as EmployeesSchema from "./api/employees";
import * as EmployeeBankRelationsSchema from "./api/employees+bank-relations";
import * as EmploymentsSchema from "./api/employees+employments";
import * as PositionsSchema from "./api/employments+positions";
import * as WagesSchema from "./api/employments+wages";
import * as EmploymentContributionsSchema from "./api/employments+contributions";
import * as ExemptionWaiversSchema from "./api/employments+exemption-waivers";
import * as StatutoryAgesSchema from "./api/statutory-ages";
import * as EmployeeAgesSchema from "./api/employee-ages";
import * as IndividualContributionAmountsSchema from "./api/employments+individual-contribution-amounts";
import * as EmploymentPositionSchema from "./api/employment-position";
import * as EmployeeSummariesSchema from "./api/employee-summaries";
import * as InsuranceSummariesSchema from "./api/insurance-summaries";
import * as SalaryCertificateSummariesSchema from "./api/salary-certificate-summaries";
import * as SalaryCertificateAttributesSchema from "./api/salary-certificate-attributes";
import * as SalaryCertificatesIssueSchema from "./api/salary-certificates+issue";
import * as InsurancesUpdateSchema from "./api/insurances+update";
import * as WageTypesSchema from "./api/wage-types";
import * as AccountingSettingsSchema from "./api/accounting+settings";
import * as BillingSettingsSchema from "./api/billing+settings";
import * as DocumentTemplatesSchema from "./api/document-templates";
import * as TemplateContentsSchema from "./api/document-templates+contents";
import * as BankRelationsSchema from "./api/bank-relations";
import * as BankRelationsStatementsImportSchema from "./api/bank-relations+statements+import";
import * as BankRelationsStatementsPreviewSchema from "./api/bank-relations+statements+preview";
import * as BankRelationSummariesSchema from "./api/bank-relation-summaries";
import * as VatMethodSummariesSchema from "./api/vat-method-summaries";
import * as MigrationDatasetSummariesSchema from "./api/migration-dataset-summaries";
import * as OrganizationMembersSchema from "./api/organization-members";
import * as InvitationsSchema from "./api/invitations";
import * as InvitationsCreateSchema from "./api/invitations+create";
import * as InvitationsPreviewSchema from "./api/invitations+preview";
import * as InvitationsAcceptSchema from "./api/invitations+accept";
import * as InvitationsDeclineSchema from "./api/invitations+decline";
import * as BankMovementsSchema from "./api/bank-movements";
import * as BankMovementsReconcileSchema from "./api/bank-movements+reconcile";
import * as BankMovementsIgnoreSchema from "./api/bank-movements+ignore";
import * as BankMovementSummariesSchema from "./api/bank-movement-summaries";
import * as ErrorSchema from "./common/error";
import * as ParamsSchema from "./common/params";
import * as PasswordSchema from "./common/password";
import * as QuerySchema from "./common/query";
import * as LedgerReportsSchema from "./api/organizations+reports+ledger";
import * as AccountBalancesView from "./api/organizations+reports+account-balances";
import * as BalanceSheetView from "./api/organizations+reports+balance-sheet";
import * as AccountLedgerSchema from "./api/organizations+reports+account-ledger";
import * as ActiveAccountsSchema from "./api/organizations+reports+active-accounts";
import * as OnboardingSchema from "./api/organizations+reports+onboarding";
import * as IncomeStatementView from "./api/organizations+reports+income-statement";
import * as VatReportsSchema from "./api/organizations+reports+vat";
import * as SalaryDeclarationSchema from "./api/organizations+reports+salary-declaration";
import * as InsuranceDeclarationSchema from "./api/organizations+reports+insurance-declaration";
import * as ChatSchema from "./api/chat";
import * as ConversationsSchema from "./api/chat+conversations";
import * as MessagesSchema from "./api/chat+conversations+messages";
import * as ApprovalsDenySchema from "./api/chat+approvals+deny";
import * as UserApiKeysSchema from "./api/user+api-keys";
import * as LlmUsageSchema from "./api/user+reports+llm-usage";
import * as AssistantSchema from "./api/user+assistant";
import * as SettingsSchema from "./api/settings";
import * as MigrationsSchema from "./api/migrations";
import * as MigrationsDatasetsSchema from "./api/migrations+datasets";
import * as MigrationsRunSchema from "./api/migrations+run";
import * as ExportsSchema from "./api/exports";
import * as SubscriptionSummariesSchema from "./api/subscription-summaries";
import * as PaymentsCheckoutSchema from "./api/payments+checkout";
import * as PaymentsManageSchema from "./api/payments+manage";
import * as ExternalPlansSchema from "./api/external-plans";
import * as CustomPlansSchema from "./api/custom-plans";

const ApiSchema = {
  Periods: PeriodsSchema,
  PeriodsClose: PeriodsCloseSchema,
  PositionsChange: PositionsChangeSchema,
  WagesChange: WagesChangeSchema,
  IndividualContributionAmountsChange: IndividualContributionAmountsChangeSchema,
  Organizations: OrganizationsSchema,
  OrganizationsDelete: OrganizationsDeleteSchema,
  OrganizationsEvents: OrganizationsEventsSchema,
  VatSettings: VatSettingsSchema,
  VatMethods: VatMethodsSchema,
  VatRates: VatRatesSchema,
  VatPeriods: VatPeriodsSchema,
  ContributionRateSummaries: ContributionRateSummariesSchema,
  OrganizationContributionRates: OrganizationContributionRatesSchema,
  StatutoryAdminCostRates: StatutoryAdminCostRatesSchema,
  WorkingSchedules: WorkingSchedulesSchema,
  Batches: BatchesSchema,
  BatchesDrafts: BatchesDraftsSchema,
  BatchesIssue: BatchesIssueSchema,
  BatchesPay: BatchesPaySchema,
  BatchesPdf: BatchesPdfSchema,
  BatchesCarryOver: BatchesCarryOverSchema,
  SalaryCertificatesIssueJobs: SalaryCertificatesIssueJobsSchema,
  SalaryCertificatesPdf: SalaryCertificatesPdfSchema,
  BatchSummaries: BatchSummariesSchema,
  PayslipSummaries: PayslipSummariesSchema,
  PayslipLines: PayslipLinesSchema,
  PayslipsPay: PayslipsPaySchema,
  PayslipLineContributionSummaries: PayslipLineContributionSummariesSchema,
  PayslipStatutoryContributions: PayslipStatutoryContributionsSchema,
  PayslipOrganizationContributions: PayslipOrganizationContributionsSchema,
  PayslipIndividualContributions: PayslipIndividualContributionsSchema,
  PayslipStatutoryAdminCosts: PayslipStatutoryAdminCostsSchema,
  WageTypeSummaries: WageTypeSummariesSchema,
  Employees: EmployeesSchema,
  EmployeeBankRelations: EmployeeBankRelationsSchema,
  Employments: EmploymentsSchema,
  Positions: PositionsSchema,
  Wages: WagesSchema,
  EmploymentContributions: EmploymentContributionsSchema,
  ExemptionWaivers: ExemptionWaiversSchema,
  StatutoryAges: StatutoryAgesSchema,
  EmployeeAges: EmployeeAgesSchema,
  IndividualContributionAmounts: IndividualContributionAmountsSchema,
  EmploymentPosition: EmploymentPositionSchema,
  EmployeeSummaries: EmployeeSummariesSchema,
  InsuranceSummaries: InsuranceSummariesSchema,
  SalaryCertificateSummaries: SalaryCertificateSummariesSchema,
  SalaryCertificateAttributes: SalaryCertificateAttributesSchema,
  SalaryCertificatesIssue: SalaryCertificatesIssueSchema,
  InsurancesUpdate: InsurancesUpdateSchema,
  WageTypes: WageTypesSchema,
  Accounts: AccountsSchema,
  SystemAccounts: SystemAccountsSchema,
  Journal: JournalSchema,
  JournalSummaries: JournalSummariesSchema,
  Auth: AuthSchema,
  Clients: ClientsSchema,
  Contacts: ContactsSchema,
  OrganizationContacts: OrganizationContactsSchema,
  ClientBillingSettings: ClientBillingSettingsSchema,
  ClientSummaries: ClientSummariesSchema,
  Invoices: InvoicesSchema,
  InvoiceSummaries: InvoiceSummariesSchema,
  Lines: LinesSchema,
  LineSummaries: LineSummariesSchema,
  InvoicesOpen: InvoicesOpenSchema,
  InvoicesPay: InvoicesPaySchema,
  InvoicesCopy: InvoicesCopySchema,
  InvoicesVoid: InvoicesVoidSchema,
  InvoicesUncollectible: InvoicesUncollectibleSchema,
  InvoicesPdf: InvoicesPdfSchema,
  Currencies: CurrenciesSchema,
  AccountingSettings: AccountingSettingsSchema,
  BillingSettings: BillingSettingsSchema,
  DocumentTemplates: DocumentTemplatesSchema,
  TemplateContents: TemplateContentsSchema,
  BankRelations: BankRelationsSchema,
  BankRelationsStatementsImport: BankRelationsStatementsImportSchema,
  BankRelationsStatementsPreview: BankRelationsStatementsPreviewSchema,
  BankRelationSummaries: BankRelationSummariesSchema,
  VatMethodSummaries: VatMethodSummariesSchema,
  MigrationDatasetSummaries: MigrationDatasetSummariesSchema,
  OrganizationMembers: OrganizationMembersSchema,
  Invitations: InvitationsSchema,
  InvitationsCreate: InvitationsCreateSchema,
  InvitationsPreview: InvitationsPreviewSchema,
  InvitationsAccept: InvitationsAcceptSchema,
  InvitationsDecline: InvitationsDeclineSchema,
  BankMovements: BankMovementsSchema,
  BankMovementsReconcile: BankMovementsReconcileSchema,
  BankMovementsIgnore: BankMovementsIgnoreSchema,
  BankMovementSummaries: BankMovementSummariesSchema,
  LedgerReports: LedgerReportsSchema,
  AccountBalances: AccountBalancesView,
  BalanceSheet: BalanceSheetView,
  AccountLedger: AccountLedgerSchema,
  ActiveAccounts: ActiveAccountsSchema,
  Onboarding: OnboardingSchema,
  IncomeStatement: IncomeStatementView,
  VatReports: VatReportsSchema,
  SalaryDeclaration: SalaryDeclarationSchema,
  InsuranceDeclaration: InsuranceDeclarationSchema,
  Chat: ChatSchema,
  Conversations: ConversationsSchema,
  Messages: MessagesSchema,
  ApprovalsDeny: ApprovalsDenySchema,
  UserApiKeys: UserApiKeysSchema,
  LlmUsage: LlmUsageSchema,
  Assistant: AssistantSchema,
  Settings: SettingsSchema,
  Migrations: MigrationsSchema,
  MigrationsDatasets: MigrationsDatasetsSchema,
  MigrationsRun: MigrationsRunSchema,
  Exports: ExportsSchema,
  SubscriptionSummaries: SubscriptionSummariesSchema,
  PaymentsCheckout: PaymentsCheckoutSchema,
  PaymentsManage: PaymentsManageSchema,
  ExternalPlans: ExternalPlansSchema,
  CustomPlans: CustomPlansSchema,
};

const CommonSchema = {
  Error: ErrorSchema,
  Params: ParamsSchema,
  Password: PasswordSchema,
  Query: QuerySchema,
};

export { ApiSchema, CommonSchema };
