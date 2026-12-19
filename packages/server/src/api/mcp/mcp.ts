// eslint-disable-next-line import/extensions
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
// eslint-disable-next-line import/extensions
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
// eslint-disable-next-line import/extensions
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { version } from "../../../../../package.json";
import { StreamableHTTPTransport } from "@hono/mcp";
import type { Context } from "hono";
import { type Option, type Result, tryCatch } from "@usenullish/nullish-common";
import type { DbStoreInitArgs } from "@usenullish/nullish-engine";
import type { TriggerJobs } from "@usenullish/nullish-schema/jobs";
import { McpToolsOrganizations } from "./_organizations";
import { McpToolsAccountingSettings } from "./_accounting-settings";
import { McpToolsBillingSettings } from "./_billing-settings";
import { McpToolsPeriods } from "./_periods";
import { McpToolsAccounts } from "./_accounts";
import { McpToolsSystemAccounts } from "./_accounts-system";
import { McpToolsVatSettings } from "./_vat-settings";
import { McpToolsVatMethods } from "./_vat-methods";
import { McpToolsVatMethodSummaries } from "./_vat-method-summaries";
import { McpToolsVatRates } from "./_vat-rates";
import { McpToolsContributionRateSummaries } from "./_contribution-rate-summaries";
import { McpToolsOrganizationContributionRates } from "./_organization-contribution-rates";
import { McpToolsStatutoryAdminCostRates } from "./_statutory-admin-cost-rates";
import { McpToolsWorkingSchedules } from "./_working-schedules";
import { McpToolsBatches } from "./_batches";
import { McpToolsBatchesDrafts } from "./_batches-drafts";
import { McpToolsBatchesIssue } from "./_batches-issue";
import { McpToolsBatchesPay } from "./_batches-pay";
import { McpToolsBatchesPdf } from "./_batches-pdf";
import { McpToolsBatchesCarryOver } from "./_batches-carry-over";
import { McpToolsSalaryCertificatesIssue } from "./_salary-certificates-issue";
import { McpToolsSalaryCertificatesPdf } from "./_salary-certificates-pdf";
import { McpToolsBatchSummaries } from "./_batch-summaries";
import { McpToolsPayslipSummaries } from "./_payslip-summaries";
import { McpToolsPayslips } from "./_payslips";
import { McpToolsPayslipsLifecycle } from "./_payslips-lifecycle";
import { McpToolsPayslipLines } from "./_payslip-lines";
import { McpToolsPayslipLineContributionSummaries } from "./_payslip-line-contribution-summaries";
import { McpToolsPayslipStatutoryContributions } from "./_payslip-statutory-contributions";
import { McpToolsPayslipOrganizationContributions } from "./_payslip-organization-contributions";
import { McpToolsPayslipIndividualContributions } from "./_payslip-individual-contributions";
import { McpToolsPayslipStatutoryAdminCosts } from "./_payslip-statutory-admin-costs";
import { McpToolsWageTypeSummaries } from "./_wage-type-summaries";
import { McpToolsEmployees } from "./_employees";
import { McpToolsEmployeeSummaries } from "./_employee-summaries";
import { McpToolsInsuranceSummaries } from "./_insurance-summaries";
import { McpToolsInsurances } from "./_insurances";
import { McpToolsEmployeeBankRelations } from "./_employee-bank-relations";
import { McpToolsSalaryCertificates } from "./_salary-certificates";
import { McpToolsEmployments } from "./_employments";
import { McpToolsPositions } from "./_positions";
import { McpToolsWages } from "./_wages";
import { McpToolsEmploymentContributions } from "./_employment-contributions";
import { McpToolsExemptionWaivers } from "./_exemption-waivers";
import { McpToolsStatutoryAges } from "./_statutory-ages";
import { McpToolsIndividualContributionAmounts } from "./_individual-contribution-amounts";
import { McpToolsWageTypes } from "./_wage-types";
import { McpToolsVatPeriods } from "./_vat-periods";
import { McpToolsDocumentTemplates } from "./_document-templates";
import { McpToolsTemplateContents } from "./_template-contents";
import { McpToolsBankRelations } from "./_bank-relations";
import { McpToolsBankMovements } from "./_bank-movements";
import { McpToolsBankRelationSummaries } from "./_bank-relation-summaries";
import { McpToolsOrganizationMembers } from "./_organization-members";
import { McpToolsInvitations } from "./_invitations";
import { McpToolsCurrencies } from "./_currencies";
import { McpToolsClients } from "./_clients";
import { McpToolsContacts } from "./_contacts";
import { McpToolsOrganizationContacts } from "./_organization-contacts";
import { McpToolsClientBillingSettings } from "./_client-billing-settings";
import { McpToolsInvoices } from "./_invoices";
import { McpToolsClientSummaries } from "./_client-summaries";
import { McpToolsInvoiceSummaries } from "./_invoice-summaries";
import { McpToolsJournalSummaries } from "./_journal-summaries";
import { McpToolsInvoicesLines } from "./_invoices-lines";
import { McpToolsInvoiceLineSummaries } from "./_invoice-line-summaries";
import { McpToolsInvoicesLifecycle } from "./_invoices-lifecycle";
import { McpToolsInvoicesPdf } from "./_invoices-pdf";
import { McpToolsExports } from "./_exports";
import { McpToolsJournal } from "./_journal";
import { McpToolsReports } from "./_reports";
import { McpToolsDocs } from "./_docs";

type McpHandlerInitArgs = DbStoreInitArgs & { jobs: TriggerJobs; readOnly: boolean };

export class McpHandler {
  readonly #server: McpServer;

  private constructor() {
    this.#server = new McpServer({ name: "nullish", version });
  }

  static create(args: McpHandlerInitArgs): McpHandler {
    const instance = new this();
    instance.#registerTools(args);
    return instance;
  }

  #registerTools({ jobs, readOnly, ...args }: McpHandlerInitArgs) {
    const server = this.#server;

    const tools = [
      McpToolsOrganizations.create({ server, args, readOnly }),
      McpToolsOrganizationMembers.create({ server, args, readOnly }),
      McpToolsInvitations.create({ server, args, readOnly }),
      McpToolsAccountingSettings.create({ server, args, readOnly }),
      McpToolsBillingSettings.create({ server, args, readOnly }),
      McpToolsPeriods.create({ server, args, readOnly }),
      McpToolsAccounts.create({ server, args, readOnly }),
      McpToolsSystemAccounts.create({ server, args, readOnly }),
      McpToolsVatSettings.create({ server, args, readOnly }),
      McpToolsVatMethods.create({ server, args, readOnly }),
      McpToolsVatMethodSummaries.create({ server, args, readOnly }),
      McpToolsVatRates.create({ server, args, readOnly }),
      McpToolsVatPeriods.create({ server, args, readOnly }),
      McpToolsContributionRateSummaries.create({ server, args, readOnly }),
      McpToolsOrganizationContributionRates.create({ server, args, readOnly }),
      McpToolsStatutoryAdminCostRates.create({ server, args, readOnly }),
      McpToolsWorkingSchedules.create({ server, args, readOnly }),
      McpToolsWageTypeSummaries.create({ server, args, readOnly }),
      McpToolsWageTypes.create({ server, args, readOnly }),
      McpToolsEmployees.create({ server, args, readOnly }),
      McpToolsEmployeeSummaries.create({ server, args, readOnly }),
      McpToolsInsuranceSummaries.create({ server, args, readOnly }),
      McpToolsInsurances.create({ server, args, readOnly }),
      McpToolsEmployeeBankRelations.create({ server, args, readOnly }),
      McpToolsSalaryCertificates.create({ server, args, readOnly }),
      McpToolsEmployments.create({ server, args, readOnly }),
      McpToolsPositions.create({ server, args, readOnly }),
      McpToolsWages.create({ server, args, readOnly }),
      McpToolsEmploymentContributions.create({ server, args, readOnly }),
      McpToolsExemptionWaivers.create({ server, args, readOnly }),
      McpToolsStatutoryAges.create({ server, args, readOnly }),
      McpToolsIndividualContributionAmounts.create({ server, args, readOnly }),
      McpToolsBatches.create({ server, args, readOnly }),
      McpToolsBatchesDrafts.create({ server, args: { ...args, jobs }, readOnly }),
      McpToolsBatchesIssue.create({ server, args: { ...args, jobs }, readOnly }),
      McpToolsBatchesPay.create({ server, args: { ...args, jobs }, readOnly }),
      McpToolsBatchesPdf.create({ server, args: { ...args, jobs }, readOnly }),
      McpToolsBatchesCarryOver.create({ server, args, readOnly }),
      McpToolsSalaryCertificatesIssue.create({ server, args: { ...args, jobs }, readOnly }),
      McpToolsSalaryCertificatesPdf.create({ server, args: { ...args, jobs }, readOnly }),
      McpToolsBatchSummaries.create({ server, args, readOnly }),
      McpToolsPayslipSummaries.create({ server, args, readOnly }),
      McpToolsPayslips.create({ server, args, readOnly }),
      McpToolsPayslipsLifecycle.create({ server, args, readOnly }),
      McpToolsPayslipLines.create({ server, args, readOnly }),
      McpToolsPayslipLineContributionSummaries.create({ server, args, readOnly }),
      McpToolsPayslipStatutoryContributions.create({ server, args, readOnly }),
      McpToolsPayslipOrganizationContributions.create({ server, args, readOnly }),
      McpToolsPayslipIndividualContributions.create({ server, args, readOnly }),
      McpToolsPayslipStatutoryAdminCosts.create({ server, args, readOnly }),
      McpToolsDocumentTemplates.create({ server, args, readOnly }),
      McpToolsTemplateContents.create({ server, args, readOnly }),
      McpToolsBankRelations.create({ server, args, readOnly }),
      McpToolsBankMovements.create({ server, args, readOnly }),
      McpToolsBankRelationSummaries.create({ server, args, readOnly }),
      McpToolsCurrencies.create({ server, args, readOnly }),
      McpToolsClients.create({ server, args, readOnly }),
      McpToolsContacts.create({ server, args, readOnly }),
      McpToolsOrganizationContacts.create({ server, args, readOnly }),
      McpToolsClientBillingSettings.create({ server, args, readOnly }),
      McpToolsClientSummaries.create({ server, args, readOnly }),
      McpToolsInvoices.create({ server, args, readOnly }),
      McpToolsInvoiceSummaries.create({ server, args, readOnly }),
      McpToolsJournalSummaries.create({ server, args, readOnly }),
      McpToolsInvoicesLines.create({ server, args, readOnly }),
      McpToolsInvoiceLineSummaries.create({ server, args, readOnly }),
      McpToolsInvoicesLifecycle.create({ server, args, readOnly }),
      McpToolsInvoicesPdf.create({ server, args: { ...args, jobs }, readOnly }),
      McpToolsExports.create({ server, args: { ...args, jobs }, readOnly }),
      McpToolsJournal.create({ server, args, readOnly }),
      McpToolsReports.create({ server, args, readOnly }),
      McpToolsDocs.create({ server, args, readOnly }),
    ];

    tools.forEach((tool) => tool.registerTools());
  }

  // In-process client, e.g. for the chat, which calls the tools without going through HTTP
  async connect(): Promise<Result<Client>> {
    return await tryCatch(async (): Promise<Client> => {
      const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();

      await this.#server.connect(serverTransport);

      const client = new Client({ name: "nullish", version });
      await client.connect(clientTransport);

      return client;
    });
  }

  async handleRequest({
    context,
    __useJsonResponseForTest__ = false,
  }: {
    context: Context;
    __useJsonResponseForTest__?: boolean;
  }): Promise<Result<Option<Response>>> {
    return await tryCatch(async (): Promise<Option<Response>> => {
      const transport = new StreamableHTTPTransport({
        // stateless mode: we don't need to share context across requests
        sessionIdGenerator: undefined,
        // returns simple json response is useful for testing purposes
        enableJsonResponse: __useJsonResponseForTest__,
      });

      await this.#server.connect(transport);

      return await transport.handleRequest(context);
    });
  }
}
