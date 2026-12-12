import * as OrganizationMembersView from "./views/core/organization-members";
import * as AccountBalancesView from "./views/ledger/account-balances";
import * as BalanceSheetView from "./views/ledger/balance-sheet";
import * as IncomeStatementView from "./views/ledger/income-statement";
import * as EmployeeAgesView from "./views/payroll/employee-ages";
import * as PayslipStatutoryScopeView from "./views/payroll/payslip-statutory-scope";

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
  },
};

export { DbView };
