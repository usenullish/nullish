import * as OrganizationMembersView from "./schemas/core/organization-members";
import * as AccountBalancesView from "./schemas/ledger/account-balances";
import * as BalanceSheetView from "./schemas/ledger/balance-sheet";
import * as IncomeStatementView from "./schemas/ledger/income-statement";
import * as EmployeeAgesView from "./schemas/payroll/employee-ages";
import * as PayslipStatutoryScopeView from "./schemas/payroll/payslip-statutory-scope";
import * as PayslipContributionsView from "./schemas/payroll/payslip-contributions";
import * as PayslipLinesContributionsView from "./schemas/payroll/payslip-lines-contributions";
import * as SalaryCertificateBoxesView from "./schemas/payroll/salary-certificate-boxes";

const ViewsSchema = {
  Core: {
    OrganizationMembersView,
  },
  Ledger: {
    AccountBalancesView,
    BalanceSheetView,
    IncomeStatementView,
  },
  Payroll: {
    EmployeeAgesView,
    PayslipStatutoryScopeView,
    PayslipContributionsView,
    PayslipLinesContributionsView,
    SalaryCertificateBoxesView,
  },
};

export { ViewsSchema };
