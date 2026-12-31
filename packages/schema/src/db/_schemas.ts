import * as OrganizationsSchema from "./schemas/core/organizations";
import * as CurrenciesSchema from "./schemas/core/currencies";
import * as MembershipsSchema from "./schemas/core/memberships";
import * as InvitationsSchema from "./schemas/core/invitations";
import * as PeriodsSchema from "./schemas/ledger/periods";
import * as AccountsSchema from "./schemas/ledger/accounts";
import * as SystemAccountsSchema from "./schemas/ledger/accounts-system";
import * as AccountAggregatesSchema from "./schemas/ledger/account-aggregates";
import * as JournalSchema from "./schemas/ledger/journal";
import * as PeriodJournalSchema from "./schemas/ledger/period-journal";
import * as PostingManualVatPostingsSchema from "./schemas/ledger/posting-manual-vat-postings";
import * as AuthSchema from "./schemas/auth/auth";
import * as ClientsSchema from "./schemas/billing/clients";
import * as ClientBillingSchema from "./schemas/billing/client-billing";
import * as InvoicesSchema from "./schemas/billing/invoices";
import * as InvoiceJournalSchema from "./schemas/billing/invoice-journal";
import * as StatementsSchema from "./schemas/banking/statements";
import * as MovementsSchema from "./schemas/banking/movements";
import * as MovementJournalSchema from "./schemas/banking/movement-journal";
import * as EmployeesSchema from "./schemas/payroll/employees";
import * as EmployeeBankRelationsSchema from "./schemas/payroll/bank";
import * as EmploymentsSchema from "./schemas/payroll/employments";
import * as WorkingSchedulesSchema from "./schemas/payroll/working-schedules";
import * as WageTypesSchema from "./schemas/payroll/wage-types";
import * as WagesSchema from "./schemas/payroll/wages";
import * as SystemWageTypesSchema from "./schemas/payroll/wage-types-system";
import * as OrganizationContributionRatesSchema from "./schemas/payroll/organization-contribution-rates";
import * as EmploymentContributionsSchema from "./schemas/payroll/employment-contributions";
import * as ExemptionWaiversSchema from "./schemas/payroll/exemption-waivers";
import * as SalaryCertificatesSchema from "./schemas/payroll/salary-certificates";
import * as IndividualContributionAmountsSchema from "./schemas/payroll/individual-contribution-amounts";
import * as StatutoryContributionRatesSchema from "./schemas/payroll/statutory-contribution-rates";
import * as StatutoryAgesSchema from "./schemas/payroll/statutory-ages";
import * as StatutoryAdminCostRatesSchema from "./schemas/payroll/statutory-admin-cost-rates";
import * as BatchesSchema from "./schemas/payroll/batches";
import * as BatchExchangeRatesSchema from "./schemas/payroll/batch-exchange-rates";
import * as PayslipsSchema from "./schemas/payroll/payslips";
import * as BatchJournalSchema from "./schemas/payroll/batch-journal";
import * as PayslipJournalSchema from "./schemas/payroll/payslip-journal";
import * as PayslipAggregatesSchema from "./schemas/payroll/payslip-aggregates";
import * as EmploymentAggregatesSchema from "./schemas/payroll/employment-aggregates";
import * as VatSchema from "./schemas/core/vat";
import * as AccountingSchema from "./schemas/core/accounting";
import * as BankSchema from "./schemas/core/bank";
import * as BillingSchema from "./schemas/core/billing";
import * as PayrollSchema from "./schemas/core/payroll";
import * as DocumentsSchema from "./schemas/core/documents";
import * as OrganizationContactsSchema from "./schemas/core/contacts";
import * as UsersSchema from "./schemas/auth/users";
import * as LlmUsagesSchema from "./schemas/metering/llm-usages";
import * as LlmReservationsSchema from "./schemas/metering/llm-reservations";
import * as ConversationsSchema from "./schemas/chat/conversations";
import * as MessagesSchema from "./schemas/chat/messages";
import * as LogsSchema from "./schemas/audit/logs";
import * as MigrationsSchema from "./schemas/migration/migrations";
import * as MigrationDatasetsSchema from "./schemas/migration/datasets";
import * as PlanRulesSchema from "./schemas/subscription/plan-rules";
import * as PlansSchema from "./schemas/subscription/plans";
import * as ExternalProductsSchema from "./schemas/subscription/external-products";
import * as CustomProductsSchema from "./schemas/subscription/custom-products";
import * as CustomPricesSchema from "./schemas/subscription/custom-prices";
import * as SubscriptionSettingsSchema from "./schemas/subscription/subscription-settings";
import * as SubscriptionsSchema from "./schemas/subscription/subscriptions";
import * as SubscriptionReferencesSchema from "./schemas/subscription/subscription-references";
import * as SubscriptionTaxRatesSchema from "./schemas/subscription/subscription-tax-rates";
import * as InstanceRulesSchema from "./schemas/instance/instance-rules";

const DbSchema = {
  Auth: {
    Auth: AuthSchema,
    Users: UsersSchema,
  },
  Core: {
    Organizations: OrganizationsSchema,
    Memberships: MembershipsSchema,
    Invitations: InvitationsSchema,
    Vat: VatSchema,
    Currencies: CurrenciesSchema,
    Accounting: AccountingSchema,
    Bank: BankSchema,
    Billing: BillingSchema,
    Payroll: PayrollSchema,
    Documents: DocumentsSchema,
    Contacts: OrganizationContactsSchema,
  },
  Ledger: {
    Periods: PeriodsSchema,
    Accounts: AccountsSchema,
    SystemAccounts: SystemAccountsSchema,
    AccountAggregates: AccountAggregatesSchema,
    Journal: JournalSchema,
    PeriodJournal: PeriodJournalSchema,
    PostingManualVatPostings: PostingManualVatPostingsSchema,
  },
  Billing: {
    Clients: ClientsSchema,
    ClientBilling: ClientBillingSchema,
    Invoices: InvoicesSchema,
    InvoiceJournal: InvoiceJournalSchema,
  },
  Banking: {
    Statements: StatementsSchema,
    Movements: MovementsSchema,
    MovementJournal: MovementJournalSchema,
  },
  Payroll: {
    Employees: EmployeesSchema,
    BankRelations: EmployeeBankRelationsSchema,
    Employments: EmploymentsSchema,
    WorkingSchedules: WorkingSchedulesSchema,
    WageTypes: WageTypesSchema,
    Wages: WagesSchema,
    SystemWageTypes: SystemWageTypesSchema,
    OrganizationContributionRates: OrganizationContributionRatesSchema,
    EmploymentContributions: EmploymentContributionsSchema,
    ExemptionWaivers: ExemptionWaiversSchema,
    SalaryCertificates: SalaryCertificatesSchema,
    IndividualContributionAmounts: IndividualContributionAmountsSchema,
    StatutoryContributionRates: StatutoryContributionRatesSchema,
    StatutoryAges: StatutoryAgesSchema,
    StatutoryAdminCostRates: StatutoryAdminCostRatesSchema,
    Batches: BatchesSchema,
    BatchExchangeRates: BatchExchangeRatesSchema,
    Payslips: PayslipsSchema,
    BatchJournal: BatchJournalSchema,
    PayslipJournal: PayslipJournalSchema,
    PayslipAggregates: PayslipAggregatesSchema,
    EmploymentAggregates: EmploymentAggregatesSchema,
  },
  Metering: {
    LlmUsages: LlmUsagesSchema,
    LlmReservations: LlmReservationsSchema,
  },
  Chat: {
    Conversations: ConversationsSchema,
    Messages: MessagesSchema,
  },
  Audit: {
    Logs: LogsSchema,
  },
  Migration: {
    Migrations: MigrationsSchema,
    Datasets: MigrationDatasetsSchema,
  },
  Subscription: {
    PlanRules: PlanRulesSchema,
    Plans: PlansSchema,
    ExternalProducts: ExternalProductsSchema,
    CustomProducts: CustomProductsSchema,
    CustomPrices: CustomPricesSchema,
    SubscriptionSettings: SubscriptionSettingsSchema,
    Subscriptions: SubscriptionsSchema,
    SubscriptionReferences: SubscriptionReferencesSchema,
    SubscriptionTaxRates: SubscriptionTaxRatesSchema,
  },
  Instance: {
    InstanceRules: InstanceRulesSchema,
  },
};

export { DbSchema };
