import { test } from "@playwright/test";
import { initTestSuite } from "../_test-suite";
import type { EmployeeData } from "../page-objects/employees.page";
import { EmployeesLimitPage } from "../page-objects/employees-limit.page";
import { PAYMENTS_SEED } from "../seed/payments.seed.constants";
import { LegalSex } from "../../packages/schema/src/db/constants/employees";

const getEmployeesLimitPage = initTestSuite(EmployeesLimitPage);

const maxEmployees = PAYMENTS_SEED.employees.length;

const [employee] = PAYMENTS_SEED.employees;

const newEmployee: EmployeeData = {
  firstName: "Fabio",
  lastName: "Employee Six",
  legalSex: LegalSex.MALE,
  bornOn: "1990-01-01",
  socialInsuranceNumber: "756.1234.5678.97",
};

test("signs in the seeded user", async () => {
  const employeesLimitPage = getEmployeesLimitPage();

  const { email, password } = PAYMENTS_SEED.user;

  await employeesLimitPage.signIn({ email, password });
});

test("warns once the plan's employees limit is reached", async () => {
  const employeesLimitPage = getEmployeesLimitPage();

  await employeesLimitPage.openOrganization(PAYMENTS_SEED.organizations.employeesLimit);

  await employeesLimitPage.openNewEmployee();

  await employeesLimitPage.assertLimitWarningVisible();
});

test("refuses a new employee at the limit", async () => {
  const employeesLimitPage = getEmployeesLimitPage();

  await employeesLimitPage.assertEmployeeRefused({ employee: newEmployee, maxEmployees });
});

test("employs an employee without an employment at the limit", async () => {
  const employeesLimitPage = getEmployeesLimitPage();

  await employeesLimitPage.openEmployee(employee);

  await employeesLimitPage.employ({ startOn: "2025-01-01" });
});

test("stops warning once an employee has left", async () => {
  const employeesLimitPage = getEmployeesLimitPage();

  await employeesLimitPage.openEmployee(employee);

  await employeesLimitPage.endEmployment({ endOn: "2025-12-31" });

  await employeesLimitPage.openNewEmployee();

  await employeesLimitPage.assertLimitWarningHidden();
});

test("adds a new employee in place of the one who left", async () => {
  const employeesLimitPage = getEmployeesLimitPage();

  await employeesLimitPage.startEmployee(newEmployee);

  await employeesLimitPage.openNewEmployee();

  await employeesLimitPage.assertLimitWarningVisible();
});

test("refuses employing again the employee who left at the limit", async () => {
  const employeesLimitPage = getEmployeesLimitPage();

  await employeesLimitPage.openEmployee(employee);

  await employeesLimitPage.assertEmploymentRefused({ startOn: "2026-01-01", maxEmployees });
});

test("refuses reopening the employment of the employee who left at the limit", async () => {
  const employeesLimitPage = getEmployeesLimitPage();

  await employeesLimitPage.assertReopeningRefused({ endOn: "2099-12-31", maxEmployees });
});
