import { test } from "@playwright/test";
import { initTestSuite } from "./_test-suite";
import type { JournalEntry } from "./page-objects/journal.page";
import { PayrollPage } from "./page-objects/payroll.page";
import {
  ContributionPayer,
  OrganizationContribution,
  PayslipContributionPayer,
} from "../packages/schema/src/db/constants/contributions";
import { LegalSex, ResidenceCategory } from "../packages/schema/src/db/constants/employees";
import { WageTypeContribution } from "../packages/schema/src/db/constants/wage-types";

test.setTimeout(120_000);

const getPayrollPage = initTestSuite(PayrollPage);

const year = new Date().getFullYear();
const startOn = `${year}-01-01`;
const endOfJanuary = `${year}-01-31`;

const exchangeRate = "0.93";

const insuranceKeys = {
  familyAllowance: `${OrganizationContribution.FAMILY_ALLOWANCE}:`,
  occupationalAccident: `${OrganizationContribution.OCCUPATIONAL_ACCIDENT_INSURANCE}:`,
  nonOccupationalAccident: `${OrganizationContribution.NON_OCCUPATIONAL_ACCIDENT_INSURANCE}:`,
  sickness: `${OrganizationContribution.SICKNESS_INSURANCE}:A1`,
  supplementaryAccident: `${OrganizationContribution.SUPPLEMENTARY_ACCIDENT_INSURANCE}:1`,
};

const names = {
  socialSecurity: "Social security (AHV/IV/EO)",
  unemployment: "Unemployment insurance (ALV)",
  familyAllowance: "Family allowances (FAK)",
  occupationalAccident: "Occupational accidents (BU)",
  nonOccupationalAccident: "Non-occupational accidents (NBU)",
  sickness: "Sickness daily allowance (KTG)",
  supplementaryAccident: "Supplementary accident insurance (UVGZ)",
  pension: "Occupational pension (BVG)",
  adminCosts: "Admin costs",
};

const anna = {
  firstName: "Anna",
  lastName: "Muster",
  legalSex: LegalSex.FEMALE,
  bornOn: "1990-05-14",
  socialInsuranceNumber: "756.1234.5678.97",
};

const marco = {
  firstName: "Marco",
  lastName: "Rossi",
  legalSex: LegalSex.MALE,
  bornOn: "1985-09-02",
  socialInsuranceNumber: "756.1111.2222.39",
  foreigner: { nationality: "Italy", residenceCategory: ResidenceCategory.ANNUAL },
};

const lena = {
  firstName: "Lena",
  lastName: "Keller",
  legalSex: LegalSex.FEMALE,
  bornOn: "1992-11-23",
  socialInsuranceNumber: "756.2222.3333.40",
};

const petra = {
  firstName: "Petra",
  lastName: "Meier",
  legalSex: LegalSex.FEMALE,
  bornOn: "1978-03-30",
  socialInsuranceNumber: "756.3333.4444.51",
};

const tom = {
  firstName: "Tom",
  lastName: "Frei",
  legalSex: LegalSex.MALE,
  bornOn: "1995-07-08",
  socialInsuranceNumber: "756.4444.5555.62",
};

const insured = [anna.lastName, marco.lastName, lena.lastName, petra.lastName];

const payslipExchangeRate = Number(exchangeRate);
const paymentExchangeRate = "0.94";

const issueEntry: JournalEntry = {
  reference: "Payslips issued",
  postings: [
    { account: "5000", debitInCents: 1_160_000 },
    { account: "5002", debitInCents: 100_000 },
    { account: "5700", debitInCents: 84_645 },
    { account: "5710", debitInCents: 15_120 },
    { account: "5720", debitInCents: 50_000 },
    { account: "5730", debitInCents: 3_360 },
    { account: "2270", creditInCents: 100_000 },
    { account: "2271", creditInCents: 165_285 },
    { account: "2272", creditInCents: 15_120 },
    { account: "2273", creditInCents: 15_360 },
    { account: "2274", creditInCents: 3_500 },
    { account: "1091", creditInCents: 1_113_860 },
    { account: "5000", debitInCents: 500_000, exchangeRate: payslipExchangeRate },
    { account: "5700", debitInCents: 33_590, exchangeRate: payslipExchangeRate },
    { account: "5710", debitInCents: 6_000, exchangeRate: payslipExchangeRate },
    { account: "5730", debitInCents: 500, exchangeRate: payslipExchangeRate },
    { account: "2271", creditInCents: 65_590, exchangeRate: payslipExchangeRate },
    { account: "2272", creditInCents: 6_000, exchangeRate: payslipExchangeRate },
    { account: "2273", creditInCents: 5_500, exchangeRate: payslipExchangeRate },
    { account: "2274", creditInCents: 2_500, exchangeRate: payslipExchangeRate },
    { account: "1091", creditInCents: 460_500, exchangeRate: payslipExchangeRate },
  ],
};

const annaPaymentEntry: JournalEntry = {
  reference: "Payslip payment Bank movement",
  postings: [
    { account: "1091", debitInCents: 614_700 },
    { account: "1020", creditInCents: 614_700 },
  ],
};

const lenaPaymentEntry: JournalEntry = {
  reference: "Payslip payment",
  postings: [
    { account: "1091", debitInCents: 443_000 },
    { account: "1020", creditInCents: 443_000 },
  ],
};

const petraPaymentEntry: JournalEntry = {
  reference: "Payslip payment",
  postings: [
    { account: "1091", debitInCents: 56_160 },
    { account: "1020", creditInCents: 56_160 },
  ],
};

const marcoPaymentEntry: JournalEntry = {
  reference: "Payslip payment",
  postings: [
    { account: "1091", debitInCents: 460_500, exchangeRate: payslipExchangeRate },
    { account: "1020", creditInCents: 460_500, exchangeRate: Number(paymentExchangeRate) },
    { account: "6949", debitInCents: 4_605 },
  ],
};

const januaryEntries = [
  issueEntry,
  annaPaymentEntry,
  lenaPaymentEntry,
  petraPaymentEntry,
  marcoPaymentEntry,
];

test("signs up and creates an organization", async () => {
  const payrollPage = getPayrollPage();

  await payrollPage.gotoSignUp();

  await payrollPage.signUp({
    name: "E2E User",
    email: `e2e-${crypto.randomUUID()}@example.com`,
    password: "e2e-password",
  });

  await payrollPage.createOrganization({ name: "E2E Payroll Organization" });

  await payrollPage.skipVat();

  await payrollPage.letsGo();

  await payrollPage.assertOnboardingVisible();

  payrollPage.rememberOrganization();
});

test("adds a bank account", async () => {
  const payrollPage = getPayrollPage();

  await payrollPage.createBankRelation({
    name: "E2E Bank",
    iban: "CH3908704016075473007",
    accountCode: "1020",
  });
});

test("adds a payroll contact", async () => {
  const payrollPage = getPayrollPage();

  await payrollPage.createPayrollContact({
    firstName: "Erika",
    lastName: "Beispiel",
    phone: "+41 44 123 45 67",
  });
});

test("creates the working schedule required by the employees", async () => {
  const payrollPage = getPayrollPage();

  await payrollPage.createWorkingSchedule({ weeklyHours: "42", description: "Office" });
});

test("creates the contribution rates", async () => {
  const payrollPage = getPayrollPage();

  await payrollPage.setUpContributions();

  await payrollPage.createContributionRate({
    contribution: OrganizationContribution.FAMILY_ALLOWANCE,
    payer: ContributionPayer.EMPLOYER,
    rate: "1.2",
    startOn,
  });

  await payrollPage.createContributionRate({
    contribution: OrganizationContribution.OCCUPATIONAL_ACCIDENT_INSURANCE,
    payer: ContributionPayer.EMPLOYER,
    rate: "0.1",
    startOn,
  });

  await payrollPage.createContributionRate({
    contribution: OrganizationContribution.NON_OCCUPATIONAL_ACCIDENT_INSURANCE,
    payer: ContributionPayer.EMPLOYEE,
    rate: "1",
    startOn,
  });

  await payrollPage.createContributionRate({
    contribution: OrganizationContribution.SICKNESS_INSURANCE,
    payer: ContributionPayer.EMPLOYEE,
    rate: "0.4",
    startOn,
    code: "A1",
  });

  await payrollPage.createContributionRate({
    contribution: OrganizationContribution.SUPPLEMENTARY_ACCIDENT_INSURANCE,
    payer: ContributionPayer.EMPLOYER,
    rate: "0.5",
    startOn,
    code: "1",
  });

  await payrollPage.assertContributionRate({ name: names.familyAllowance, rate: "1.2" });
  await payrollPage.assertContributionRate({ name: names.occupationalAccident, rate: "0.1" });
  await payrollPage.assertContributionRate({ name: names.nonOccupationalAccident, rate: "1" });
  await payrollPage.assertContributionRate({ name: names.sickness, rate: "0.4" });
  await payrollPage.assertContributionRate({ name: names.supplementaryAccident, rate: "0.5" });
});

test("limits the accident insurance to the maximum salary set by law", async () => {
  const payrollPage = getPayrollPage();

  await payrollPage.assertContributionRateMaxSalary({
    name: names.occupationalAccident,
    maxSalary: /148.200\.00/,
  });
  await payrollPage.assertContributionRateMaxSalary({
    name: names.nonOccupationalAccident,
    maxSalary: /148.200\.00/,
  });
  await payrollPage.assertContributionRateMaxSalary({ name: names.sickness, maxSalary: "" });
});

test("edits a contribution rate", async () => {
  const payrollPage = getPayrollPage();

  await payrollPage.editContributionRate({ name: names.sickness, rate: "0.5" });

  await payrollPage.assertContributionRate({ name: names.sickness, rate: "0.5" });
});

test("deletes a contribution rate and creates it again", async () => {
  const payrollPage = getPayrollPage();

  await payrollPage.deleteContributionRate({ name: names.supplementaryAccident });

  await payrollPage.assertNoContributionRate({ name: names.supplementaryAccident });

  await payrollPage.createContributionRate({
    contribution: OrganizationContribution.SUPPLEMENTARY_ACCIDENT_INSURANCE,
    payer: ContributionPayer.EMPLOYER,
    rate: "0.3",
    startOn,
    code: "1",
  });

  await payrollPage.assertContributionRate({ name: names.supplementaryAccident, rate: "0.3" });
});

test("creates the admin costs", async () => {
  const payrollPage = getPayrollPage();

  await payrollPage.createAdminCost({ rate: "3", startOn });

  await payrollPage.assertContributionRate({ name: names.adminCosts, rate: "3" });
});

test("creates an employee with a bank account and a monthly salary", async () => {
  const payrollPage = getPayrollPage();

  await payrollPage.createEmployee({
    employee: anna,
    bankRelation: { name: "Private account", iban: "CH9300762011623852957" },
    startOn,
    activityRate: "100",
    wage: { wageTypeCode: "1000", unitPrice: "6000" },
  });
});

test("creates a foreign employee paid in euros", async () => {
  const payrollPage = getPayrollPage();

  await payrollPage.createEmployee({
    employee: marco,
    bankRelation: { name: "Italian account", iban: "IT60X0542811101000000123456" },
    startOn,
    activityRate: "80",
    wage: { wageTypeCode: "1000", unitPrice: "5000", currency: "EUR" },
  });
});

test("creates an employee who leaves at the end of January", async () => {
  const payrollPage = getPayrollPage();

  await payrollPage.createEmployee({
    employee: lena,
    startOn,
    activityRate: "100",
    wage: { wageTypeCode: "1000", unitPrice: "5000" },
  });

  await payrollPage.openEmployee(lena);

  await payrollPage.endEmployment({ endOn: endOfJanuary });
});

test("creates an employee paid by the hour", async () => {
  const payrollPage = getPayrollPage();

  await payrollPage.createEmployee({
    employee: petra,
    startOn,
    activityRate: "10",
    wage: { wageTypeCode: "1005", unitPrice: "30", quantity: "20" },
  });
});

test("creates an employee without employment and deletes it", async () => {
  const payrollPage = getPayrollPage();

  await payrollPage.startEmployee(tom);
  await payrollPage.skipEmployeeBankRelation();
  await payrollPage.finishEmployeeLater();

  await payrollPage.assertEmployees({ lastNames: [...insured, tom.lastName] });

  await payrollPage.deleteEmployee(tom);

  await payrollPage.assertEmployees({ lastNames: insured });
});

test("adds a bonus paid once in January", async () => {
  const payrollPage = getPayrollPage();

  await payrollPage.openEmployee(anna);

  await payrollPage.addWage({
    wage: { wageTypeCode: "1210", unitPrice: "1000", startOn: endOfJanuary },
  });

  await payrollPage.assertWages({ names: ["Monthly salary", "Bonus"] });
});

test("waives the exemption of a small salary", async () => {
  const payrollPage = getPayrollPage();

  await payrollPage.openEmployee(petra);

  await payrollPage.addSmallSalaryWaiver({ startYear: year });
});

test("adds insurances to an employee", async () => {
  const payrollPage = getPayrollPage();

  await payrollPage.openEmployee(anna);
  await payrollPage.openEmployeeTab({ tab: "insurances" });

  await payrollPage.addEmployeeInsurance({ insuranceKey: insuranceKeys.supplementaryAccident });
  await payrollPage.addEmployeeInsurance({ insuranceKey: insuranceKeys.sickness });

  await payrollPage.assertEmployeeInsurances({
    names: [names.supplementaryAccident, names.sickness],
  });
});

test("deletes an insurance of an employee", async () => {
  const payrollPage = getPayrollPage();

  await payrollPage.deleteEmployeeInsurance({ name: names.sickness });

  await payrollPage.assertEmployeeInsurances({ names: [names.supplementaryAccident] });
});

test("adds and edits the pension of an employee", async () => {
  const payrollPage = getPayrollPage();

  await payrollPage.addEmployeePension({ amount: "280", startOn });

  await payrollPage.assertEmployeePension({ amount: "280.00" });

  await payrollPage.editEmployeePension({ amount: "300" });

  await payrollPage.assertEmployeePension({ amount: "300.00" });
});

test("shows the insurance of the employee on the insurances page", async () => {
  const payrollPage = getPayrollPage();

  await payrollPage.openInsurances();

  await payrollPage.assertInsured({
    lastNames: [anna.lastName],
    insuranceKey: insuranceKeys.supplementaryAccident,
  });
  await payrollPage.assertNotInsured({
    lastNames: [marco.lastName, lena.lastName, petra.lastName],
    insuranceKey: insuranceKeys.supplementaryAccident,
  });
});

test("discards the changes of the insurances", async () => {
  const payrollPage = getPayrollPage();

  const insurance = {
    lastName: anna.lastName,
    insuranceKey: insuranceKeys.occupationalAccident,
  };

  await payrollPage.toggleInsurance(insurance);

  await payrollPage.assertInsured({
    lastNames: [insurance.lastName],
    insuranceKey: insurance.insuranceKey,
  });

  await payrollPage.discardInsurances();

  await payrollPage.assertNotInsured({
    lastNames: [insurance.lastName],
    insuranceKey: insurance.insuranceKey,
  });
});

test("insures nobody without a selection", async () => {
  const payrollPage = getPayrollPage();

  await payrollPage.assertNoInsuranceSelection();
});

test("insures all employees at once", async () => {
  const payrollPage = getPayrollPage();

  await payrollPage.selectAllInsuranceEmployees();

  for (const insuranceKey of [
    insuranceKeys.familyAllowance,
    insuranceKeys.occupationalAccident,
    insuranceKeys.nonOccupationalAccident,
  ]) {
    await payrollPage.insureSelection({ insuranceKey });

    await payrollPage.assertInsured({ lastNames: insured, insuranceKey });
  }

  await payrollPage.clearInsuranceSelection();
});

test("removes the selected employee from an insurance", async () => {
  const payrollPage = getPayrollPage();

  await payrollPage.selectInsuranceEmployees({ lastNames: [petra.lastName] });

  await payrollPage.removeSelection({ insuranceKey: insuranceKeys.nonOccupationalAccident });

  await payrollPage.assertNotInsured({
    lastNames: [petra.lastName],
    insuranceKey: insuranceKeys.nonOccupationalAccident,
  });

  await payrollPage.clearInsuranceSelection();
});

test("insures employees one by one and saves", async () => {
  const payrollPage = getPayrollPage();

  await payrollPage.toggleInsurance({
    lastName: anna.lastName,
    insuranceKey: insuranceKeys.sickness,
  });
  await payrollPage.toggleInsurance({
    lastName: marco.lastName,
    insuranceKey: insuranceKeys.sickness,
  });
  await payrollPage.toggleInsurance({
    lastName: lena.lastName,
    insuranceKey: insuranceKeys.supplementaryAccident,
  });

  await payrollPage.saveInsurances();

  await payrollPage.toggleInsurance({
    lastName: lena.lastName,
    insuranceKey: insuranceKeys.supplementaryAccident,
  });

  await payrollPage.saveInsurances();
});

test("keeps the insurances after a reload", async () => {
  const payrollPage = getPayrollPage();

  await payrollPage.openInsurances();

  await payrollPage.assertInsured({
    lastNames: insured,
    insuranceKey: insuranceKeys.familyAllowance,
  });
  await payrollPage.assertInsured({
    lastNames: insured,
    insuranceKey: insuranceKeys.occupationalAccident,
  });
  await payrollPage.assertInsured({
    lastNames: [anna.lastName, marco.lastName, lena.lastName],
    insuranceKey: insuranceKeys.nonOccupationalAccident,
  });
  await payrollPage.assertNotInsured({
    lastNames: [petra.lastName],
    insuranceKey: insuranceKeys.nonOccupationalAccident,
  });
  await payrollPage.assertInsured({
    lastNames: [anna.lastName, marco.lastName],
    insuranceKey: insuranceKeys.sickness,
  });
  await payrollPage.assertNotInsured({
    lastNames: [lena.lastName, petra.lastName],
    insuranceKey: insuranceKeys.sickness,
  });
  await payrollPage.assertNotInsured({
    lastNames: [lena.lastName],
    insuranceKey: insuranceKeys.supplementaryAccident,
  });
});

test("adds the pension of an employee from the insurances page", async () => {
  const payrollPage = getPayrollPage();

  await payrollPage.addPensionFromInsurances({
    lastName: lena.lastName,
    amount: "200",
    startOn,
  });

  await payrollPage.openEmployee(lena);
  await payrollPage.openEmployeeTab({ tab: "insurances" });

  await payrollPage.assertEmployeePension({ amount: "200.00" });
});

test("generates the payslips of January with the exchange rate of the month", async () => {
  const payrollPage = getPayrollPage();

  await payrollPage.generatePayslips({ month: 1, exchangeRate });

  await payrollPage.assertBatch({
    status: "Draft",
    payslips: 4,
    grossInCents: 1_725_000,
    toPayInCents: 1_542_125,
  });
});

test("calculates the payslip of each employee", async () => {
  const payrollPage = getPayrollPage();

  await payrollPage.assertPayslip({
    lastName: anna.lastName,
    status: "Draft",
    grossInCents: 700_000,
    toPayInCents: 614_700,
  });
  await payrollPage.assertPayslip({
    lastName: marco.lastName,
    status: "Draft",
    grossInCents: 500_000,
    toPayInCents: 460_500,
  });
  await payrollPage.assertPayslip({
    lastName: lena.lastName,
    status: "Draft",
    grossInCents: 500_000,
    toPayInCents: 443_000,
  });
  await payrollPage.assertPayslip({
    lastName: petra.lastName,
    status: "Draft",
    grossInCents: 60_000,
    toPayInCents: 56_160,
  });
});

test("details the wages and contributions of a payslip", async () => {
  const payrollPage = getPayrollPage();

  await payrollPage.openPayslip(anna);

  await payrollPage.assertPayslipLine({
    name: "Monthly salary",
    employeeInCents: 600_000,
    employerInCents: 0,
  });
  await payrollPage.assertPayslipLine({
    name: "Bonus",
    employeeInCents: 100_000,
    employerInCents: 0,
  });
  await payrollPage.assertPayslipLine({
    name: names.socialSecurity,
    employeeInCents: -37_100,
    employerInCents: 37_100,
  });
  await payrollPage.assertPayslipLine({
    name: names.unemployment,
    employeeInCents: -7_700,
    employerInCents: 7_700,
  });
  await payrollPage.assertPayslipLine({
    name: names.familyAllowance,
    employeeInCents: 0,
    employerInCents: 8_400,
  });
  await payrollPage.assertPayslipLine({
    name: names.occupationalAccident,
    employeeInCents: 0,
    employerInCents: 700,
  });
  await payrollPage.assertPayslipLine({
    name: names.nonOccupationalAccident,
    employeeInCents: -7_000,
    employerInCents: 0,
  });
  await payrollPage.assertPayslipLine({
    name: names.sickness,
    employeeInCents: -3_500,
    employerInCents: 0,
  });
  await payrollPage.assertPayslipLine({
    name: names.supplementaryAccident,
    employeeInCents: 0,
    employerInCents: 2_100,
  });
  await payrollPage.assertPayslipLine({
    name: names.pension,
    employeeInCents: -30_000,
    employerInCents: 30_000,
  });
  await payrollPage.assertPayslipLine({
    name: names.adminCosts,
    employeeInCents: 0,
    employerInCents: 2_225,
  });
});

test("charges only the insurances of the employee", async () => {
  const payrollPage = getPayrollPage();

  await payrollPage.openBatch({ month: "January" });

  await payrollPage.openPayslip(petra);

  await payrollPage.assertPayslipLine({
    name: "Hourly wage",
    employeeInCents: 60_000,
    employerInCents: 0,
  });
  await payrollPage.assertPayslipLine({
    name: names.socialSecurity,
    employeeInCents: -3_180,
    employerInCents: 3_180,
  });
  await payrollPage.assertPayslipLine({
    name: names.unemployment,
    employeeInCents: -660,
    employerInCents: 660,
  });

  await payrollPage.assertNoPayslipLine({ name: names.nonOccupationalAccident });
  await payrollPage.assertNoPayslipLine({ name: names.sickness });
  await payrollPage.assertNoPayslipLine({ name: names.supplementaryAccident });
  await payrollPage.assertNoPayslipLine({ name: names.pension });
});

test("edits a contribution of a draft", async () => {
  const payrollPage = getPayrollPage();

  await payrollPage.openBatch({ month: "January" });

  await payrollPage.openPayslip(anna);

  await payrollPage.editPayslipContribution({
    name: names.pension,
    payer: PayslipContributionPayer.EMPLOYEE,
    value: "250",
  });

  await payrollPage.assertPayslipLine({
    name: names.pension,
    employeeInCents: -25_000,
    employerInCents: 30_000,
  });

  await payrollPage.openBatch({ month: "January" });

  await payrollPage.assertPayslip({
    lastName: anna.lastName,
    status: "Draft",
    grossInCents: 700_000,
    toPayInCents: 619_700,
  });
});

test("deletes a draft and adds it again", async () => {
  const payrollPage = getPayrollPage();

  await payrollPage.deletePayslip(anna);

  await payrollPage.addMissingPayslips();

  await payrollPage.assertPayslip({
    lastName: anna.lastName,
    status: "Draft",
    grossInCents: 700_000,
    toPayInCents: 614_700,
  });

  await payrollPage.assertBatch({
    status: "Draft",
    payslips: 4,
    grossInCents: 1_725_000,
    toPayInCents: 1_542_125,
  });
});

test("finalizes the month", async () => {
  const payrollPage = getPayrollPage();

  await payrollPage.finalizeBatch();

  await payrollPage.assertBatch({
    status: "Issued",
    payslips: 4,
    grossInCents: 1_725_000,
    toPayInCents: 1_542_125,
  });
});

test("books the salaries and contributions of the month", async () => {
  const payrollPage = getPayrollPage();

  await payrollPage.assertJournal({ entries: [issueEntry] });
});

test("imports the statement with the payments of the salaries", async () => {
  const payrollPage = getPayrollPage();

  await payrollPage.openBankRelation();

  await payrollPage.uploadStatementOfYear({ file: "salaries.camt053.xml", year });

  await payrollPage.importStatement();
});

test("pays a payslip with its bank movement", async () => {
  const payrollPage = getPayrollPage();

  await payrollPage.bookPayslipMovement({ bankReference: "SALARY-MUSTER" });
});

test("ignores the bank movement of a salary in euros", async () => {
  const payrollPage = getPayrollPage();

  await payrollPage.ignoreLastMovement({ bankReference: "SALARY-ROSSI" });
});

test("pays only the payslip of the reconciled movement", async () => {
  const payrollPage = getPayrollPage();

  await payrollPage.openBatch({ month: "January" });

  await payrollPage.assertPayslip({
    lastName: anna.lastName,
    status: "Paid",
    grossInCents: 700_000,
    toPayInCents: 614_700,
  });
  await payrollPage.assertPayslip({
    lastName: marco.lastName,
    status: "Issued",
    grossInCents: 500_000,
    toPayInCents: 460_500,
  });

  await payrollPage.assertJournal({ entries: [issueEntry, annaPaymentEntry] });
});

test("refuses to pay different currencies together", async () => {
  const payrollPage = getPayrollPage();

  await payrollPage.openBatch({ month: "January" });

  await payrollPage.selectPayslips({ lastNames: [marco.lastName, lena.lastName] });

  await payrollPage.assertSelectionNotPayable();
});

test("pays the selected payslips", async () => {
  const payrollPage = getPayrollPage();

  await payrollPage.openBatch({ month: "January" });

  await payrollPage.selectPayslips({ lastNames: [lena.lastName, petra.lastName] });

  await payrollPage.paySelection();

  await payrollPage.assertPayslip({
    lastName: lena.lastName,
    status: "Paid",
    grossInCents: 500_000,
    toPayInCents: 443_000,
  });
  await payrollPage.assertPayslip({
    lastName: petra.lastName,
    status: "Paid",
    grossInCents: 60_000,
    toPayInCents: 56_160,
  });
  await payrollPage.assertPayslip({
    lastName: marco.lastName,
    status: "Issued",
    grossInCents: 500_000,
    toPayInCents: 460_500,
  });
});

test("pays the salary in euros by hand at another exchange rate", async () => {
  const payrollPage = getPayrollPage();

  await payrollPage.openPayslip(marco);

  await payrollPage.assertPayslipStatus({ status: "Issued" });

  await payrollPage.payPayslip({ exchangeRate: paymentExchangeRate });

  await payrollPage.assertPayslipStatus({ status: "Paid" });
});

test("closes the month with the last payment", async () => {
  const payrollPage = getPayrollPage();

  await payrollPage.openBatch({ month: "January" });

  await payrollPage.assertBatch({
    status: "Paid",
    payslips: 4,
    grossInCents: 1_725_000,
    toPayInCents: 1_542_125,
  });
});

test("books the payments and the exchange rate loss", async () => {
  const payrollPage = getPayrollPage();

  await payrollPage.assertJournal({ entries: januaryEntries });
});

test("declares the salaries", async () => {
  const payrollPage = getPayrollPage();

  await payrollPage.assertSalaryDeclaration({
    year,
    lines: [
      { lastName: lena.lastName, salaryInCents: 500_000 },
      { lastName: petra.lastName, salaryInCents: 60_000 },
      { lastName: anna.lastName, salaryInCents: 700_000 },
      { lastName: marco.lastName, salaryInCents: 465_000 },
    ],
    socialSecurityInCents: 1_725_000,
    unemploymentInsuranceInCents: 1_725_000,
    unemploymentInsuranceAboveMaxInCents: 0,
    familyAllowanceInCents: 1_725_000,
  });
});

test("declares the insured salaries", async () => {
  const payrollPage = getPayrollPage();

  await payrollPage.assertInsuranceDeclaration({
    year,
    insurance: WageTypeContribution.ACCIDENT_INSURANCE,
    lines: [
      {
        lastName: lena.lastName,
        insurance: names.occupationalAccident,
        salaryInCents: 500_000,
      },
      {
        lastName: lena.lastName,
        insurance: names.nonOccupationalAccident,
        salaryInCents: 500_000,
      },
      {
        lastName: petra.lastName,
        insurance: names.occupationalAccident,
        salaryInCents: 60_000,
      },
      {
        lastName: anna.lastName,
        insurance: names.occupationalAccident,
        salaryInCents: 700_000,
      },
      {
        lastName: anna.lastName,
        insurance: names.nonOccupationalAccident,
        salaryInCents: 700_000,
      },
      {
        lastName: marco.lastName,
        insurance: names.occupationalAccident,
        salaryInCents: 465_000,
      },
      {
        lastName: marco.lastName,
        insurance: names.nonOccupationalAccident,
        salaryInCents: 465_000,
      },
    ],
    totals: [
      { label: "BU, 3 women", value: 1_260_000 },
      { label: "BU, 1 man", value: 465_000 },
      { label: "NBU, 2 women", value: 1_200_000 },
      { label: "NBU, 1 man", value: 465_000 },
    ],
  });

  await payrollPage.assertInsuranceDeclaration({
    year,
    insurance: OrganizationContribution.SUPPLEMENTARY_ACCIDENT_INSURANCE,
    lines: [
      {
        lastName: anna.lastName,
        insurance: `${names.supplementaryAccident} · 1`,
        salaryInCents: 700_000,
      },
    ],
    totals: [{ label: "UVGZ · 1, 1 woman", value: 700_000 }],
  });

  await payrollPage.assertInsuranceDeclaration({
    year,
    insurance: OrganizationContribution.SICKNESS_INSURANCE,
    lines: [
      {
        lastName: anna.lastName,
        insurance: `${names.sickness} · A1`,
        salaryInCents: 700_000,
      },
      {
        lastName: marco.lastName,
        insurance: `${names.sickness} · A1`,
        salaryInCents: 465_000,
      },
    ],
    totals: [
      { label: "KTG · A1, 1 woman", value: 700_000 },
      { label: "KTG · A1, 1 man", value: 465_000 },
    ],
  });
});

test("generates February without the employee who left", async () => {
  const payrollPage = getPayrollPage();

  await payrollPage.generatePayslips({ month: 2, exchangeRate });

  await payrollPage.assertBatch({
    status: "Draft",
    payslips: 3,
    grossInCents: 1_125_000,
    toPayInCents: 1_007_025,
  });
});

test("carries over February as paid", async () => {
  const payrollPage = getPayrollPage();

  await payrollPage.carryOverBatch();

  await payrollPage.assertBatch({
    status: "Paid",
    payslips: 3,
    grossInCents: 1_125_000,
    toPayInCents: 1_007_025,
  });
});

test("books nothing for the month carried over", async () => {
  const payrollPage = getPayrollPage();

  await payrollPage.assertJournal({ entries: januaryEntries });
});

test("declares the salaries carried over", async () => {
  const payrollPage = getPayrollPage();

  await payrollPage.assertSalaryDeclaration({
    year,
    lines: [
      { lastName: lena.lastName, salaryInCents: 500_000 },
      { lastName: petra.lastName, salaryInCents: 120_000 },
      { lastName: anna.lastName, salaryInCents: 1_300_000 },
      { lastName: marco.lastName, salaryInCents: 930_000 },
    ],
    socialSecurityInCents: 2_850_000,
    unemploymentInsuranceInCents: 2_850_000,
    unemploymentInsuranceAboveMaxInCents: 0,
    familyAllowanceInCents: 2_850_000,
  });
});

test("generates March and deletes it", async () => {
  const payrollPage = getPayrollPage();

  await payrollPage.generatePayslips({ month: 3, exchangeRate });

  await payrollPage.assertBatches({ months: ["January", "February", "March"] });

  await payrollPage.deleteBatch({ month: "March" });

  await payrollPage.assertBatches({ months: ["January", "February"] });
});

test("edits the salary certificate of the employee who left", async () => {
  const payrollPage = getPayrollPage();

  await payrollPage.openEmployee(lena);
  await payrollPage.openEmployeeTab({ tab: "certificates" });

  await payrollPage.assertSalaryCertificate({ year, status: "Draft" });

  await payrollPage.editSalaryCertificate({ remarks: "E2E remarks" });
});

test("issues the salary certificate", async () => {
  const payrollPage = getPayrollPage();

  await payrollPage.issueSalaryCertificate();

  await payrollPage.assertSalaryCertificate({ year, status: "Issued" });
});

test("prints the salary certificate", async () => {
  const payrollPage = getPayrollPage();

  await payrollPage.printSalaryCertificate();
});

test("prints a payslip", async () => {
  const payrollPage = getPayrollPage();

  await payrollPage.openBatch({ month: "January" });

  await payrollPage.openPayslip(anna);

  await payrollPage.printPayslip();
});

test("prints the payslips of a month", async () => {
  const payrollPage = getPayrollPage();

  await payrollPage.openBatch({ month: "January" });

  await payrollPage.printBatch();
});
