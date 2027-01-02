import { Resource, type ResourceClass } from "./_factories/resource";
import { OrganizationsHandlers } from "./_organizations";
import { OrganizationsEventsHandlers } from "./_organizations+events";
import { VatSettingsHandlers } from "./_organizations+vat+settings";
import { VatMethodsHandlers } from "./_organizations+vat+methods";
import { VatRatesHandlers } from "./_organizations+vat+rates";
import { ContributionRateSummariesHandlers } from "./_organizations+payroll+contribution-rate-summaries";
import { OrganizationContributionRatesHandlers } from "./_organizations+payroll+contribution-rates";
import { StatutoryAdminCostRatesHandlers } from "./_organizations+payroll+admin-cost-rates";
import { WorkingSchedulesHandlers } from "./_organizations+payroll+working-schedules";
import { BatchesHandlers } from "./_organizations+payroll+batches";
import { BatchesDraftsHandlers } from "./_batches+drafts";
import { BatchesDraftsMissingHandlers } from "./_batches+drafts+missing";
import { BatchesDraftsJobsHandlers } from "./_batches+drafts+jobs";
import { BatchesIssueHandlers } from "./_batches+issue";
import { BatchesIssueJobsHandlers } from "./_batches+issue+jobs";
import { BatchesPayHandlers } from "./_batches+pay";
import { BatchesPayJobsHandlers } from "./_batches+pay+jobs";
import { BatchesPdfGenerateHandlers } from "./_batches+pdf+generate";
import { BatchesPdfJobsHandlers } from "./_batches+pdf+jobs";
import { BatchesPdfDocumentsDownloadHandlers } from "./_batches+pdf+documents+download";
import { BatchesCarryOverHandlers } from "./_batches+carry-over";
import { SalaryCertificatesIssueJobsHandlers } from "./_organizations+payroll+salary-certificates+issue";
import { SalaryCertificatesIssueJobsStateHandlers } from "./_organizations+payroll+salary-certificates+issue+jobs";
import { SalaryCertificatesPdfGenerateHandlers } from "./_organizations+payroll+salary-certificates+pdf+generate";
import { SalaryCertificatesPdfJobsHandlers } from "./_organizations+payroll+salary-certificates+pdf+jobs";
import { SalaryCertificatesPdfDocumentsDownloadHandlers } from "./_organizations+payroll+salary-certificates+pdf+documents+download";
import { BatchSummariesHandlers } from "./_payroll+batch-summaries";
import { OrganizationBatchSummariesHandlers } from "./_organizations+payroll+batch-summaries";
import { PayslipSummariesHandlers } from "./_batches+payslip-summaries";
import { PayslipsHandlers } from "./_payslips";
import { PayslipsPayHandlers } from "./_payslips+pay";
import { PayslipLinesHandlers } from "./_payslips+lines";
import { PayslipLineContributionSummariesHandlers } from "./_payslips+line-contribution-summaries";
import { PayslipStatutoryContributionsHandlers } from "./_payslip-statutory-contributions";
import { PayslipOrganizationContributionsHandlers } from "./_payslip-organization-contributions";
import { PayslipIndividualContributionsHandlers } from "./_payslip-individual-contributions";
import { PayslipIndividualContributionsUpdateAmountHandlers } from "./_payslip-individual-contributions+update-amount";
import { PayslipStatutoryAdminCostsHandlers } from "./_payslip-statutory-admin-costs";
import { WageTypeSummariesHandlers } from "./_organizations+payroll+wage-type-summaries";
import { EmployeeSummariesHandlers } from "./_organizations+payroll+employee-summaries";
import { InsuranceSummariesHandlers } from "./_organizations+payroll+insurance-summaries";
import { EmployeeBankRelationsHandlers } from "./_employees+bank-relations";
import { SalaryCertificateSummariesHandlers } from "./_employees+salary-certificate-summaries";
import { SalaryCertificateAttributesHandlers } from "./_salary-certificate-attributes";
import { SalaryCertificatesIssueHandlers } from "./_salary-certificates+issue";
import { EmploymentsHandlers } from "./_employees+employments";
import { PositionsHandlers } from "./_employments+positions";
import { WagesHandlers } from "./_employments+wages";
import { EmploymentContributionsHandlers } from "./_employments+contributions";
import { ExemptionWaiversHandlers } from "./_employments+exemption-waivers";
import { StatutoryAgesHandlers } from "./_statutory-ages";
import { EmployeeAgesHandlers } from "./_payroll+employee-ages";
import { IndividualContributionAmountsHandlers } from "./_employments+individual-contribution-amounts";
import { EmploymentPositionsHandlers } from "./_organizations+payroll+employment-positions";
import { EmployeesHandlers } from "./_organizations+payroll+employees";
import { WageTypesHandlers } from "./_organizations+payroll+wage-types";
import { VatPeriodsHandlers } from "./_organizations+vat+periods";
import { AccountsHandlers } from "./_organizations+accounts";
import { PeriodsHandlers } from "./_organizations+periods";
import { PeriodsCloseHandlers } from "./_periods+close";
import { PositionsChangeHandlers } from "./_positions+change";
import { InsurancesUpdateHandlers } from "./_insurances+update";
import { WagesChangeHandlers } from "./_wages+change";
import { IndividualContributionAmountsChangeHandlers } from "./_individual-contribution-amounts+change";
import { ClientsHandlers } from "./_organizations+clients";
import { ContactsHandlers } from "./_clients+contacts";
import { ClientBillingSettingsHandlers } from "./_clients+billing+settings";
import { InvoicesHandlers } from "./_organizations+invoices";
import { ClientSummariesHandlers } from "./_organizations+client-summaries";
import { InvoiceSummariesHandlers } from "./_organizations+invoice-summaries";
import { JournalSummariesHandlers } from "./_organizations+journal-summaries";
import { LinesHandlers } from "./_invoices+lines";
import { LineSummariesHandlers } from "./_invoices+line-summaries";
import { InvoicesOpenHandlers } from "./_invoices+open";
import { JournalsHandlers } from "./_organizations+journal";
import { JournalCreateHandlers } from "./_organizations+journal+create";
import { JournalUpdateHandlers } from "./_journal+update";
import { CurrenciesHandlers } from "./_currencies";
import { AccountingSettingsHandlers } from "./_organizations+accouting+settings";
import { BillingSettingsHandlers } from "./_organizations+billing+settings";
import { SubscriptionSummariesHandlers } from "./_organizations+subscription-summaries";
import { PaymentsCheckoutHandlers } from "./_organizations+payments+checkout";
import { PaymentsManageHandlers } from "./_organizations+payments+manage";
import { ExternalPlansHandlers } from "./_subscription+external-plans";
import { CustomPlansHandlers } from "./_subscription+custom-plans";
import { DocumentTemplatesHandlers } from "./_organizations+document-templates";
import { TemplateContentsHandlers } from "./_document-templates+contents";
import { BankRelationsHandlers } from "./_organizations+bank-relations";
import { OrganizationContactsHandlers } from "./_organizations+contacts";
import { BankRelationsStatementsImportHandlers } from "./_bank-relations+statements+import";
import { BankRelationsStatementsPreviewHandlers } from "./_bank-relations+statements+preview";
import { BankRelationSummariesHandlers } from "./_organizations+bank-relation-summaries";
import { VatMethodSummariesHandlers } from "./_organizations+vat+method-summaries";
import { OrganizationMembersHandlers } from "./_organizations+members";
import { MembersDeleteHandlers } from "./_members+delete";
import { OrganizationsDeleteHandlers } from "./_organizations+delete";
import { InvitationsHandlers } from "./_organizations+invitations";
import { InvitationsCreateHandlers } from "./_organizations+invitations+create";
import { InvitationsPreviewHandlers } from "./_invitations+preview";
import { InvitationsAcceptHandlers } from "./_invitations+accept";
import { InvitationsDeclineHandlers } from "./_invitations+decline";
import { BankMovementsHandlers } from "./_bank-relations+movements";
import { BankMovementSummariesHandlers } from "./_bank-relations+movement-summaries";
import { BankMovementsReconcileHandlers } from "./_bank-movements+reconcile";
import { BankMovementsIgnoreHandlers } from "./_bank-movements+ignore";
import { InvoicesPayHandlers } from "./_invoices+pay";
import { InvoicesCopyHandlers } from "./_invoices+copy";
import { InvoicesVoidHandlers } from "./_invoices+void";
import { InvoicesUncollectibleHandlers } from "./_invoices+uncollectible";
import { SystemAccountsHandlers } from "./_organizations+accounts-system";
import type { App } from "../types/app";
import { OrganizationsReports } from "./_organizations+reports";
import { OrganizationsReportsVat } from "./_organizations+reports+vat";
import { OrganizationsReportsSalaryDeclaration } from "./_organizations+reports+salary-declaration";
import { OrganizationsReportsInsuranceDeclaration } from "./_organizations+reports+insurance-declaration";
import { OrganizationsReportsAccountLedger } from "./_organizations+reports+account-ledger";
import { OrganizationsReportsActiveAccounts } from "./_organizations+reports+active-accounts";
import { OrganizationsReportsOnboarding } from "./_organizations+reports+onboarding";
import { InvoicesPdfGenerateHandlers } from "./_invoices+pdf+generate";
import { InvoicesPdfJobsHandlers } from "./_invoices+pdf+jobs";
import { InvoicesPdfDocumentsDownloadHandlers } from "./_invoices+pdf+documents+download";
import { ChatHandlers } from "./_chat";
import { ConversationsHandlers } from "./_chat+conversations";
import { OrganizationConversationsHandlers } from "./_organizations+conversations";
import { MessagesHandlers } from "./_chat+conversations+messages";
import { ApprovalsDenyHandlers } from "./_chat+approvals+deny";
import { UserApiKeysHandlers } from "./_user+api-keys";
import { UserReportsLlmUsage } from "./_user+reports+llm-usage";
import { UserAssistant } from "./_user+assistant";
import { MigrationsHandlers } from "./_organizations+migrations";
import { MigrationDatasetSummariesHandlers } from "./_organizations+migration-dataset-summaries";
import { MigrationsDatasetsHandlers } from "./_migrations+datasets";
import { MigrationsRunHandlers } from "./_migrations+run";
import { MigrationsRunJobsHandlers } from "./_migrations+run+jobs";
import { OrganizationsExportsGenerateHandlers } from "./_organizations+exports+generate";
import { OrganizationsExportsJobsHandlers } from "./_organizations+exports+jobs";
import { OrganizationsExportsDownloadHandlers } from "./_organizations+exports+download";

const initResource = ({
  resourceClass,
  app,
}: {
  resourceClass: ResourceClass;
  app: App;
}): Resource => resourceClass.create({ app });

const RESOURCES = [
  OrganizationsHandlers,
  OrganizationsEventsHandlers,
  OrganizationsDeleteHandlers,
  OrganizationMembersHandlers,
  MembersDeleteHandlers,
  InvitationsPreviewHandlers,
  InvitationsAcceptHandlers,
  InvitationsDeclineHandlers,
  InvitationsHandlers,
  InvitationsCreateHandlers,
  VatSettingsHandlers,
  VatMethodsHandlers,
  VatRatesHandlers,
  VatPeriodsHandlers,
  VatMethodSummariesHandlers,
  ContributionRateSummariesHandlers,
  OrganizationContributionRatesHandlers,
  StatutoryAdminCostRatesHandlers,
  WorkingSchedulesHandlers,
  BatchesHandlers,
  BatchesDraftsHandlers,
  BatchesDraftsMissingHandlers,
  BatchesDraftsJobsHandlers,
  BatchesIssueHandlers,
  BatchesIssueJobsHandlers,
  BatchesPayHandlers,
  BatchesPayJobsHandlers,
  BatchesPdfGenerateHandlers,
  BatchesPdfJobsHandlers,
  BatchesPdfDocumentsDownloadHandlers,
  BatchesCarryOverHandlers,
  SalaryCertificatesIssueJobsHandlers,
  SalaryCertificatesIssueJobsStateHandlers,
  SalaryCertificatesPdfGenerateHandlers,
  SalaryCertificatesPdfJobsHandlers,
  SalaryCertificatesPdfDocumentsDownloadHandlers,
  BatchSummariesHandlers,
  OrganizationBatchSummariesHandlers,
  PayslipSummariesHandlers,
  PayslipsHandlers,
  PayslipsPayHandlers,
  PayslipLinesHandlers,
  PayslipLineContributionSummariesHandlers,
  PayslipStatutoryContributionsHandlers,
  PayslipOrganizationContributionsHandlers,
  PayslipIndividualContributionsHandlers,
  PayslipIndividualContributionsUpdateAmountHandlers,
  PayslipStatutoryAdminCostsHandlers,
  WageTypeSummariesHandlers,
  EmployeesHandlers,
  EmployeeSummariesHandlers,
  InsuranceSummariesHandlers,
  EmployeeBankRelationsHandlers,
  SalaryCertificateSummariesHandlers,
  SalaryCertificateAttributesHandlers,
  SalaryCertificatesIssueHandlers,
  EmploymentsHandlers,
  PositionsHandlers,
  WagesHandlers,
  EmploymentContributionsHandlers,
  ExemptionWaiversHandlers,
  StatutoryAgesHandlers,
  EmployeeAgesHandlers,
  IndividualContributionAmountsHandlers,
  EmploymentPositionsHandlers,
  WageTypesHandlers,
  AccountingSettingsHandlers,
  BillingSettingsHandlers,
  SubscriptionSummariesHandlers,
  PaymentsCheckoutHandlers,
  PaymentsManageHandlers,
  ExternalPlansHandlers,
  CustomPlansHandlers,
  DocumentTemplatesHandlers,
  TemplateContentsHandlers,
  OrganizationContactsHandlers,
  BankRelationsHandlers,
  BankRelationsStatementsImportHandlers,
  BankRelationsStatementsPreviewHandlers,
  BankRelationSummariesHandlers,
  BankMovementsHandlers,
  BankMovementSummariesHandlers,
  BankMovementsReconcileHandlers,
  BankMovementsIgnoreHandlers,
  AccountsHandlers,
  SystemAccountsHandlers,
  PeriodsHandlers,
  PeriodsCloseHandlers,
  PositionsChangeHandlers,
  InsurancesUpdateHandlers,
  WagesChangeHandlers,
  IndividualContributionAmountsChangeHandlers,
  ClientsHandlers,
  ContactsHandlers,
  ClientBillingSettingsHandlers,
  ClientSummariesHandlers,
  InvoicesHandlers,
  InvoiceSummariesHandlers,
  JournalSummariesHandlers,
  LinesHandlers,
  LineSummariesHandlers,
  InvoicesOpenHandlers,
  InvoicesPayHandlers,
  InvoicesCopyHandlers,
  InvoicesVoidHandlers,
  InvoicesUncollectibleHandlers,
  InvoicesPdfGenerateHandlers,
  InvoicesPdfJobsHandlers,
  InvoicesPdfDocumentsDownloadHandlers,
  JournalsHandlers,
  JournalCreateHandlers,
  JournalUpdateHandlers,
  CurrenciesHandlers,
  OrganizationsReports,
  OrganizationsReportsVat,
  OrganizationsReportsSalaryDeclaration,
  OrganizationsReportsInsuranceDeclaration,
  OrganizationsReportsAccountLedger,
  OrganizationsReportsActiveAccounts,
  OrganizationsReportsOnboarding,
  ChatHandlers,
  ConversationsHandlers,
  OrganizationConversationsHandlers,
  MessagesHandlers,
  ApprovalsDenyHandlers,
  UserApiKeysHandlers,
  UserReportsLlmUsage,
  UserAssistant,
  MigrationsHandlers,
  MigrationDatasetSummariesHandlers,
  MigrationsDatasetsHandlers,
  MigrationsRunHandlers,
  MigrationsRunJobsHandlers,
  OrganizationsExportsGenerateHandlers,
  OrganizationsExportsJobsHandlers,
  OrganizationsExportsDownloadHandlers,
];

export const initResources = ({ app }: { app: App }) =>
  RESOURCES.map((resourceClass) => initResource({ resourceClass, app }));
