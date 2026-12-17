import * as OrganizationMembersView from "./views/core/organization-members";
import * as AccountBalancesView from "./views/ledger/account-balances";
import * as BalanceSheetView from "./views/ledger/balance-sheet";
import * as IncomeStatementView from "./views/ledger/income-statement";
import * as EmployeeAgesView from "./views/payroll/employee-ages";
import * as PayslipStatutoryScopeView from "./views/payroll/payslip-statutory-scope";
import * as PayslipContributionsView from "./views/payroll/payslip-contributions";
import * as PayslipLinesContributionsView from "./views/payroll/payslip-lines-contributions";
import * as SalaryCertificateBoxesView from "./views/payroll/salary-certificate-boxes";

const DbView = {
  Core: {
    OrganizationMembers: OrganizationMembersView,
  },
  Ledger: {
    AccountBalances: AccountBalancesView,
    BalanceSheet: BalanceSheetView,
    IncomeStatement: IncomeStatementView,
  },
  Payroll: {
    EmployeeAges: EmployeeAgesView,
    PayslipStatutoryScope: PayslipStatutoryScopeView,
    PayslipContributions: PayslipContributionsView,
    PayslipLinesContributions: PayslipLinesContributionsView,
    SalaryCertificateBoxes: SalaryCertificateBoxesView,
  },
};

export { DbView };
