import type { ReportsSchema } from "./_schemas";
import type { z } from "zod";

interface Reports {
  Ledger: {
    Args: z.infer<typeof ReportsSchema.LedgerSchema.LedgerReportArgsSchema>;
    AccountBalances: {
      Result: z.infer<typeof ReportsSchema.LedgerSchema.AccountBalancesSchema>;
    };
    BalanceSheet: {
      Result: z.infer<typeof ReportsSchema.LedgerSchema.BalanceSheetSchema>;
    };
    IncomeStatement: {
      Result: z.infer<typeof ReportsSchema.LedgerSchema.IncomeStatementSchema>;
    };
    AccountLedger: {
      Args: z.infer<typeof ReportsSchema.LedgerSchema.AccountLedgerArgsSchema>;
      Result: z.infer<typeof ReportsSchema.LedgerSchema.AccountLedgerSchema>;
      Totals: z.infer<typeof ReportsSchema.LedgerSchema.AccountLedgerTotalsSchema>;
      Report: z.infer<typeof ReportsSchema.LedgerSchema.AccountLedgerReportSchema>;
      SortField: z.infer<typeof ReportsSchema.LedgerSchema.AccountLedgerSortFieldSchema>;
      Filter: z.infer<typeof ReportsSchema.LedgerSchema.FilterAccountLedgerSchema>;
    };
    ActiveAccountIds: {
      Result: z.infer<typeof ReportsSchema.LedgerSchema.ActiveAccountIdsSchema>;
    };
  };
  Vat: {
    Declaration: {
      Args: z.infer<typeof ReportsSchema.VatSchema.VatDeclarationArgsSchema>;
      Result: z.infer<typeof ReportsSchema.VatSchema.VatDeclarationResultSchema>;
    };
  };
  Metering: {
    LlmUsage: {
      Args: z.infer<typeof ReportsSchema.MeteringSchema.LlmUsageArgsSchema>;
      Result: z.infer<typeof ReportsSchema.MeteringSchema.LlmUsageResultSchema>;
    };
  };
  Onboarding: {
    Result: z.infer<typeof ReportsSchema.OnboardingSchema.OnboardingResultSchema>;
  };
  SalaryDeclaration: {
    Args: z.infer<typeof ReportsSchema.SalaryDeclarationSchema.SalaryDeclarationArgsSchema>;
    Result: z.infer<typeof ReportsSchema.SalaryDeclarationSchema.SalaryDeclarationResultSchema>;
    SortField: z.infer<
      typeof ReportsSchema.SalaryDeclarationSchema.SalaryDeclarationSortFieldSchema
    >;
  };
  InsuranceDeclaration: {
    Args: z.infer<typeof ReportsSchema.InsuranceDeclarationSchema.InsuranceDeclarationArgsSchema>;
    Result: z.infer<
      typeof ReportsSchema.InsuranceDeclarationSchema.InsuranceDeclarationResultSchema
    >;
    SortField: Reports["SalaryDeclaration"]["SortField"];
  };
}

export type { Reports };
