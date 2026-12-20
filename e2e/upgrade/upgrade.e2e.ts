import { test } from "@playwright/test";
import { initTestSuite } from "../_test-suite";
import { UpgradePage } from "../page-objects/upgrade.page";
import { assertNotEmptyString } from "../../packages/common/src/asserts/strings";
import { LegalSex, ResidenceCategory } from "../../packages/schema/src/db/constants/employees";

test.setTimeout(120_000);

const getUpgradePage = initTestSuite(UpgradePage);

const startOn = `${new Date().getFullYear()}-01-01`;

const marco = {
  firstName: "Marco",
  lastName: "Rossi",
  legalSex: LegalSex.MALE,
  bornOn: "1985-09-02",
  socialInsuranceNumber: "756.1111.2222.39",
  foreigner: { nationality: "Italy", residenceCategory: ResidenceCategory.ANNUAL },
};

test("signs in a user of the previous release", async () => {
  const upgradePage = getUpgradePage();

  const email = process.env.E2E_UPGRADE_EMAIL;

  assertNotEmptyString(email, "E2E_UPGRADE_EMAIL is not set.");

  await upgradePage.signIn({ email, password: "e2e-password" });
});

test("keeps the invoices of the previous release", async () => {
  const upgradePage = getUpgradePage();

  await upgradePage.assertInvoices({
    clientName: "E2E Client",
    total: "300.00",
    statuses: ["Open", "Draft"],
  });
});

test("creates an employee with the wage types added by the upgrade", async () => {
  const upgradePage = getUpgradePage();

  await upgradePage.createWorkingSchedule({ weeklyHours: "42", description: "Office" });

  await upgradePage.createEmployee({
    employee: marco,
    startOn,
    activityRate: "100",
    wage: { wageTypeCode: "1000", unitPrice: "5000", currency: "EUR" },
  });
});

test("generates and finalizes a first month of payslips", async () => {
  const upgradePage = getUpgradePage();

  await upgradePage.generatePayslips({ month: 1, exchangeRate: "0.93" });

  await upgradePage.assertPayslip({
    lastName: marco.lastName,
    status: "Draft",
    grossInCents: 500_000,
    toPayInCents: 468_000,
  });

  await upgradePage.finalizeBatch();

  await upgradePage.assertPayslip({
    lastName: marco.lastName,
    status: "Issued",
    grossInCents: 500_000,
    toPayInCents: 468_000,
  });
});
