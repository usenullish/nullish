import * as OrganizationsSchema from "./schemas/core/organizations";
import * as CurrenciesSchema from "./schemas/core/currencies";
import * as VatSchema from "./schemas/core/vat";
import * as MembershipsSchema from "./schemas/core/memberships";
import * as InvitationsSchema from "./schemas/core/invitations";
import * as PeriodsSchema from "./schemas/ledger/periods";
import * as AccountsSchema from "./schemas/ledger/accounts";
import * as SystemAccountsSchema from "./schemas/ledger/accounts-system";
import * as JournalEntriesSchema from "./schemas/ledger/journal_entries";
import * as PostingsSchema from "./schemas/ledger/postings";
import * as PeriodJournalSchema from "./schemas/ledger/period-journal";
import * as PostingManualVatPostingsSchema from "./schemas/ledger/posting-manual-vat-postings";
import * as UsersSchema from "./schemas/auth/users";
import * as SessionsSchema from "./schemas/auth/sessions";
import * as ApiKeysSchema from "./schemas/auth/api-keys";
import * as ClientsSchema from "./schemas/billing/clients";
import * as ClientBillingSchema from "./schemas/billing/client-billing";
import * as InvoicesSchema from "./schemas/billing/invoices";
import * as InvoiceJournalSchema from "./schemas/billing/invoice-journal";
import * as StatementsSchema from "./schemas/banking/statements";
import * as MovementsSchema from "./schemas/banking/movements";
import * as MovementJournalSchema from "./schemas/banking/movement-journal";
import * as AccountingSchema from "./schemas/core/accounting";
import * as BankSchema from "./schemas/core/bank";
import * as BillingSchema from "./schemas/core/billing";
import * as PayrollSchema from "./schemas/core/payroll";
import * as DocumentsSchema from "./schemas/core/documents";
import * as OrganizationContactsSchema from "./schemas/core/contacts";
import * as LlmUsagesSchema from "./schemas/metering/llm-usages";
import * as LlmReservationsSchema from "./schemas/metering/llm-reservations";
import * as ConversationsSchema from "./schemas/chat/conversations";
import * as MessagesSchema from "./schemas/chat/messages";
import * as ApprovalsSchema from "./schemas/chat/approvals";
import * as MigrationsSchema from "./schemas/migration/migrations";
import * as PlanRulesSchema from "./schemas/subscription/plan-rules";
import * as PlansSchema from "./schemas/subscription/plans";
import * as ExternalProductsSchema from "./schemas/subscription/external-products";
import * as CustomProductsSchema from "./schemas/subscription/custom-products";
import * as CustomPricesSchema from "./schemas/subscription/custom-prices";
import * as SubscriptionSettingsSchema from "./schemas/subscription/subscription-settings";
import * as SubscriptionsSchema from "./schemas/subscription/subscriptions";
import * as SubscriptionReferencesSchema from "./schemas/subscription/subscription-references";
import * as SubscriptionTaxRatesSchema from "./schemas/subscription/subscription-tax-rates";
import * as DatasetsSchema from "./schemas/migration/datasets";
import * as InstanceRulesSchema from "./schemas/instance/instance-rules";
import * as ContributionRatesSchema from "./schemas/payroll/contribution-rates";
import * as StatutoryAdminCostRatesSchema from "./schemas/payroll/statutory-admin-cost-rates";
import * as EmployeesSchema from "./schemas/payroll/employees";
import * as EmploymentsSchema from "./schemas/payroll/employments";
import * as EmployeeBankRelationsSchema from "./schemas/payroll/bank-relations";
import * as WageTypesSchema from "./schemas/payroll/wage-types";
import * as WagesSchema from "./schemas/payroll/wages";
import * as BatchesSchema from "./schemas/payroll/batches";
import * as BatchExchangeRatesSchema from "./schemas/payroll/batch-exchange-rates";
import * as PayslipsSchema from "./schemas/payroll/payslips";
import * as BatchJournalSchema from "./schemas/payroll/batch-journal";
import * as PayslipJournalSchema from "./schemas/payroll/payslip-journal";
import * as PayslipAggregatesSchema from "./schemas/payroll/payslip-aggregates";
import * as EmploymentAggregatesSchema from "./schemas/payroll/employment-aggregates";
import * as EmploymentContributionsSchema from "./schemas/payroll/employment-contributions";
import * as ExemptionWaiversSchema from "./schemas/payroll/exemption-waivers";
import * as SalaryCertificatesSchema from "./schemas/payroll/salary-certificates";
import * as StatutoryAgesSchema from "./schemas/payroll/statutory-ages";
import * as IndividualContributionAmountsSchema from "./schemas/payroll/individual-contribution-amounts";
import * as WorkingSchedulesSchema from "./schemas/payroll/working-schedules";

const RecordsSchema = {
  Auth: {
    UsersSchema,
    SessionsSchema,
    ApiKeysSchema,
  },
  Core: {
    OrganizationsSchema,
    MembershipsSchema,
    InvitationsSchema,
    VatSchema,
    CurrenciesSchema,
    AccountingSchema,
    BillingSchema,
    PayrollSchema,
    DocumentsSchema,
    BankSchema,
    OrganizationContactsSchema,
  },
  Ledger: {
    PeriodsSchema,
    AccountsSchema,
    SystemAccountsSchema,
    JournalEntriesSchema,
    PostingsSchema,
    PeriodJournalSchema,
    PostingManualVatPostingsSchema,
  },
  Billing: {
    ClientsSchema,
    ClientBillingSchema,
    InvoicesSchema,
    InvoiceJournalSchema,
  },
  Banking: {
    StatementsSchema,
    MovementsSchema,
    MovementJournalSchema,
  },
  Metering: {
    LlmUsagesSchema,
    LlmReservationsSchema,
  },
  Chat: {
    ConversationsSchema,
    MessagesSchema,
    ApprovalsSchema,
  },
  Migration: {
    MigrationsSchema,
    DatasetsSchema,
  },
  Subscription: {
    PlanRulesSchema,
    PlansSchema,
    ExternalProductsSchema,
    CustomProductsSchema,
    CustomPricesSchema,
    SubscriptionSettingsSchema,
    SubscriptionsSchema,
    SubscriptionReferencesSchema,
    SubscriptionTaxRatesSchema,
  },
  Instance: {
    InstanceRulesSchema,
  },
  Payroll: {
    ContributionRatesSchema,
    StatutoryAdminCostRatesSchema,
    EmployeesSchema,
    EmploymentsSchema,
    EmployeeBankRelationsSchema,
    WageTypesSchema,
    WagesSchema,
    EmploymentContributionsSchema,
    ExemptionWaiversSchema,
    SalaryCertificatesSchema,
    StatutoryAgesSchema,
    IndividualContributionAmountsSchema,
    WorkingSchedulesSchema,
    BatchesSchema,
    BatchExchangeRatesSchema,
    PayslipsSchema,
    PayslipAggregatesSchema,
    EmploymentAggregatesSchema,
    BatchJournalSchema,
    PayslipJournalSchema,
  },
};

export { RecordsSchema };
