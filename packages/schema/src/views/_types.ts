import type { ViewsSchema } from "./_schemas";
import type { z } from "zod";

interface Views {
  Core: {
    OrganizationMembers: {
      Select: z.infer<
        typeof ViewsSchema.Core.OrganizationMembersView.SelectOrganizationMembersView
      >;
    };
  };
  Ledger: {
    AccountBalances: {
      Select: z.infer<typeof ViewsSchema.Ledger.AccountBalancesView.SelectAccountBalancesView>;
    };
    BalanceSheet: {
      Select: z.infer<typeof ViewsSchema.Ledger.BalanceSheetView.SelectBalanceSheetView>;
    };
    IncomeStatement: {
      Select: z.infer<typeof ViewsSchema.Ledger.IncomeStatementView.SelectIncomeStatementView>;
    };
  };
  Payroll: {
    EmployeeAges: {
      Select: z.infer<typeof ViewsSchema.Payroll.EmployeeAgesView.SelectEmployeeAgesView>;
    };
    PayslipStatutoryScope: {
      Select: z.infer<
        typeof ViewsSchema.Payroll.PayslipStatutoryScopeView.SelectPayslipStatutoryScopeView
      >;
    };
    PayslipContributions: {
      Select: z.infer<
        typeof ViewsSchema.Payroll.PayslipContributionsView.SelectPayslipContributionsView
      >;
    };
    PayslipLinesContributions: {
      Select: z.infer<
        typeof ViewsSchema.Payroll.PayslipLinesContributionsView.SelectPayslipLinesContributionsView
      >;
      Filter: z.infer<
        typeof ViewsSchema.Payroll.PayslipLinesContributionsView.FilterPayslipLinesContributionsView
      >;
    };
    SalaryCertificateBoxes: {
      Select: z.infer<
        typeof ViewsSchema.Payroll.SalaryCertificateBoxesView.SelectSalaryCertificateBoxesView
      >;
    };
  };
}

export type { Views };
