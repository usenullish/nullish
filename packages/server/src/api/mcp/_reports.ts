import {
  AccountBalancesReport,
  AccountLedgerReport,
  ActiveAccountsReport,
  BalanceSheetReport,
  IncomeStatementReport,
} from "@usenullish/nullish-engine/ledger";
import { VatDeclarationReport } from "@usenullish/nullish-engine/core";
import {
  InsuranceDeclarationReport,
  SalaryDeclarationReport,
} from "@usenullish/nullish-engine/payroll";
import {
  ApiSchema,
  CommonSchema,
  encodeAccountLedgerResponse,
} from "@usenullish/nullish-schema/server";
import type { Views } from "@usenullish/nullish-schema/views";
import { BigIntCodec, TimestampCodec, encodeWithCodecs } from "@usenullish/nullish-common";
import * as z from "zod";
import { toJsonSchema } from "../types/json-response";
import { READ_ONLY_TOOL, McpTools, type McpToolsInitArgs } from "./_tools";

export class McpToolsReports extends McpTools {
  private constructor(args: McpToolsInitArgs) {
    super(args);
  }

  static create(args: McpToolsInitArgs): McpToolsReports {
    return new this(args);
  }

  override registerReadOnlyTools() {
    this.#registerGetAccountBalances();
    this.#registerGetBalanceSheet();
    this.#registerGetIncomeStatement();
    this.#registerGetAccountLedger();
    this.#registerGetActiveAccounts();
    this.#registerGetVatDeclaration();
    this.#registerGetSalaryDeclaration();
    this.#registerGetInsuranceDeclaration();
  }

  override registerWriteTools() {}

  #registerGetAccountBalances() {
    this.registerTool({
      title: "get_account_balances",
      annotations: READ_ONLY_TOOL,
      description:
        "Returns the debit, credit and balance of each account of an organization within an accounting period. Amounts are expressed in the smallest currency unit.",
      inputSchema: z.strictObject({
        organizationId: ApiSchema.Organizations.OrganizationSchema.shape.id,
        periodId: ApiSchema.LedgerReports.GetLedgerReportQuerySchema.shape.periodId,
      }),
      outputSchema: toJsonSchema(ApiSchema.AccountBalances.GetAccountBalancesResponseSchema),
      fn: async ({ organizationId, periodId }) => {
        const result = await AccountBalancesReport.create({
          ...this._args,
          organizationId,
        }).list({ periodId });

        return this.mapResult(result, (accountBalances) => ({
          accountBalances: accountBalances.map(this.#encodeResponse),
        }));
      },
    });
  }

  #registerGetAccountLedger() {
    this.registerTool({
      title: "get_account_ledger",
      annotations: READ_ONLY_TOOL,
      description:
        "Returns the postings of one account of an organization within an accounting period, each with its journal entry and the balance of the account after it. The balance is always computed in date order over the whole period, whatever the filters, sort and page. Use it to explain how the balance of an account is made up. Amounts are expressed in the smallest currency unit.",
      inputSchema: z.strictObject({
        organizationId: ApiSchema.Organizations.OrganizationSchema.shape.id,
        periodId: ApiSchema.AccountLedger.GetAccountLedgerQuerySchema.shape.periodId,
        accountId: ApiSchema.AccountLedger.GetAccountLedgerQuerySchema.shape.accountId,
        query: CommonSchema.Query.ListQuerySchema,
        filters: ApiSchema.AccountLedger.GetAccountLedgerFiltersSchema.optional(),
      }),
      outputSchema: toJsonSchema(ApiSchema.AccountLedger.GetAccountLedgerResponseSchema),
      fn: async ({ organizationId, periodId, accountId, query, filters }) => {
        const result = await AccountLedgerReport.create({
          ...this._args,
          organizationId,
        }).list({ periodId, accountId, ...query, filters });

        return this.mapResult(result, encodeAccountLedgerResponse);
      },
    });
  }

  #registerGetActiveAccounts() {
    this.registerTool({
      title: "get_active_accounts",
      annotations: READ_ONLY_TOOL,
      description:
        "Returns the ids of the accounts of an organization that have at least one posting within an accounting period, ordered by account code.",
      inputSchema: z.strictObject({
        organizationId: ApiSchema.Organizations.OrganizationSchema.shape.id,
        periodId: ApiSchema.LedgerReports.GetLedgerReportQuerySchema.shape.periodId,
      }),
      outputSchema: toJsonSchema(ApiSchema.ActiveAccounts.GetActiveAccountsResponseSchema),
      fn: async ({ organizationId, periodId }) => {
        const result = await ActiveAccountsReport.create({
          ...this._args,
          organizationId,
        }).list({ periodId });

        return this.mapResult(result, (accountIds) => ({ accountIds }));
      },
    });
  }

  #registerGetBalanceSheet() {
    this.registerTool({
      title: "get_balance_sheet",
      annotations: READ_ONLY_TOOL,
      description:
        "Returns the balance sheet (assets, liabilities and equity) of an organization for an accounting period. Amounts are expressed in the smallest currency unit.",
      inputSchema: z.strictObject({
        organizationId: ApiSchema.Organizations.OrganizationSchema.shape.id,
        periodId: ApiSchema.LedgerReports.GetLedgerReportQuerySchema.shape.periodId,
      }),
      outputSchema: toJsonSchema(ApiSchema.BalanceSheet.GetBalanceSheetResponseSchema),
      fn: async ({ organizationId, periodId }) => {
        const result = await BalanceSheetReport.create({
          ...this._args,
          organizationId,
        }).list({ periodId });

        return this.mapResult(result, (balanceSheet) => ({
          balanceSheet: balanceSheet.map(this.#encodeResponse),
        }));
      },
    });
  }

  #registerGetIncomeStatement() {
    this.registerTool({
      title: "get_income_statement",
      annotations: READ_ONLY_TOOL,
      description:
        "Returns the income statement (revenues and expenses) of an organization for an accounting period. Amounts are expressed in the smallest currency unit.",
      inputSchema: z.strictObject({
        organizationId: ApiSchema.Organizations.OrganizationSchema.shape.id,
        periodId: ApiSchema.LedgerReports.GetLedgerReportQuerySchema.shape.periodId,
      }),
      outputSchema: toJsonSchema(ApiSchema.IncomeStatement.GetIncomeStatementResponseSchema),
      fn: async ({ organizationId, periodId }) => {
        const result = await IncomeStatementReport.create({
          ...this._args,
          organizationId,
        }).list({ periodId });

        return this.mapResult(result, (incomeStatement) => ({
          incomeStatement: incomeStatement.map(this.#encodeResponse),
        }));
      },
    });
  }

  #registerGetVatDeclaration() {
    this.registerTool({
      title: "get_vat_declaration",
      annotations: READ_ONLY_TOOL,
      description: "Generates the VAT declaration of an organization for a VAT period.",
      inputSchema: z.strictObject({
        organizationId: ApiSchema.Organizations.OrganizationSchema.shape.id,
        values: ApiSchema.VatReports.GenerateVatDeclarationRequestSchema,
      }),
      outputSchema: toJsonSchema(ApiSchema.VatReports.GenerateVatDeclarationResponseSchema),
      fn: async ({ organizationId, values }) => {
        const result = await VatDeclarationReport.create({
          ...this._args,
          organizationId,
        }).generate(values);

        return this.mapResult(result, (declaration) =>
          encodeWithCodecs({
            schema: ApiSchema.VatReports.GenerateVatDeclarationResponseSchema,
            value: declaration,
          }),
        );
      },
    });
  }

  #registerGetSalaryDeclaration() {
    this.registerTool({
      title: "get_salary_declaration",
      annotations: READ_ONLY_TOOL,
      description:
        "Returns the salaries of a year that an organization declares to the AHV: one line per employment with the salary subject to AHV/IV/EO, two when the employee retires during the year and keeps working, and the totals subject to AHV/IV/EO, ALV1 (up to the yearly maximum salary), ALV2 (above it) and FAK, always over the whole year, whatever the page. Only the issued and paid payslips count. Amounts are expressed in the smallest unit of the base currency.",
      inputSchema: z.strictObject({
        organizationId: ApiSchema.Organizations.OrganizationSchema.shape.id,
        year: ApiSchema.SalaryDeclaration.GetSalaryDeclarationRequestSchema.shape.year,
        query: CommonSchema.Query.ListQuerySchema,
      }),
      outputSchema: toJsonSchema(ApiSchema.SalaryDeclaration.GetSalaryDeclarationResponseSchema),
      fn: async ({ organizationId, year, query }) => {
        const result = await SalaryDeclarationReport.create({
          ...this._args,
          organizationId,
        }).list({ year, ...query });

        return this.mapResult(result, (declaration) =>
          encodeWithCodecs({
            schema: ApiSchema.SalaryDeclaration.GetSalaryDeclarationResponseSchema,
            value: declaration,
          }),
        );
      },
    });
  }

  #registerGetInsuranceDeclaration() {
    this.registerTool({
      title: "get_insurance_declaration",
      annotations: READ_ONLY_TOOL,
      description:
        "Returns the insured salaries of a year that an organization declares to an insurer: accident_insurance (UVG, occupational and non-occupational accidents), supplementary_accident_insurance (UVGZ) or sickness_insurance (KTG). One line per employment, contribution and code of the contract, and the totals per contribution, code and legal sex with the number of employees, always over the whole year, whatever the page. Only the issued and paid payslips count. Amounts are expressed in the smallest unit of the base currency.",
      inputSchema: z.strictObject({
        organizationId: ApiSchema.Organizations.OrganizationSchema.shape.id,
        year: ApiSchema.InsuranceDeclaration.GetInsuranceDeclarationRequestSchema.shape.year,
        insurance:
          ApiSchema.InsuranceDeclaration.GetInsuranceDeclarationRequestSchema.shape.insurance,
        query: CommonSchema.Query.ListQuerySchema,
      }),
      outputSchema: toJsonSchema(
        ApiSchema.InsuranceDeclaration.GetInsuranceDeclarationResponseSchema,
      ),
      fn: async ({ organizationId, year, insurance, query }) => {
        const result = await InsuranceDeclarationReport.create({
          ...this._args,
          organizationId,
        }).list({ year, insurance, ...query });

        return this.mapResult(result, (declaration) =>
          encodeWithCodecs({
            schema: ApiSchema.InsuranceDeclaration.GetInsuranceDeclarationResponseSchema,
            value: declaration,
          }),
        );
      },
    });
  }

  #encodeResponse = (
    data:
      | Views["Ledger"]["AccountBalances"]["Select"]
      | Views["Ledger"]["BalanceSheet"]["Select"]
      | Views["Ledger"]["IncomeStatement"]["Select"],
  ) => ({
    ...data,
    totalDebit: encodeWithCodecs({ schema: BigIntCodec, value: data.totalDebit }),
    totalCredit: encodeWithCodecs({ schema: BigIntCodec, value: data.totalCredit }),
    balance: encodeWithCodecs({ schema: BigIntCodec, value: data.balance }),
    computedAt: encodeWithCodecs({ schema: TimestampCodec, value: data.computedAt }),
  });
}
