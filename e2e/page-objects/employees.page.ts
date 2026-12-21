import { expect, type Locator } from "@playwright/test";
import { PayrollSettingsPage } from "./payroll-settings.page";
import { testIds } from "../../packages/client/app/kit/tests/test-ids.constants";
import {
  type LegalSex,
  type ResidenceCategory,
  WorkingTime,
} from "../../packages/schema/src/db/constants/employees";
import { TIMEOUT_AVERAGE } from "../_e2e.constants";

export interface EmployeeData {
  firstName: string;
  lastName: string;
  legalSex: LegalSex;
  bornOn: string;
  socialInsuranceNumber: string;
  foreigner?: { nationality: string; residenceCategory: ResidenceCategory };
}

export interface WageData {
  wageTypeCode: string;
  unitPrice: string;
  currency?: string;
  quantity?: string;
  startOn?: string;
}

type EmployeeTab =
  | "details"
  | "bank-relations"
  | "employments"
  | "wages"
  | "insurances"
  | "exemptions"
  | "certificates";

export class EmployeesPage extends PayrollSettingsPage {
  async openEmployees(): Promise<void> {
    await this.page.goto(`${this.organizationPath}/payroll/employees`);
  }

  async openEmployee({ lastName }: { lastName: string }): Promise<void> {
    await this.openEmployees();

    await this.#employee({ lastName }).getByTestId(testIds.employees.actions).click();
    await this.click(testIds.employees.open);

    await expect(this.page).toHaveURL(/\/payroll\/employees\/[0-9a-f-]{36}$/);
  }

  async openEmployeeTab({ tab }: { tab: EmployeeTab }): Promise<void> {
    await this.click(`${testIds.employees.tab}-${tab}`);

    await expect(this.page).toHaveURL(
      tab === "details"
        ? /\/payroll\/employees\/[0-9a-f-]{36}$/
        : new RegExp(`/payroll/employees/[0-9a-f-]{36}/${tab}$`),
    );
  }

  async startEmployee(employee: EmployeeData): Promise<void> {
    await this.submitEmployee(employee);

    await expect(this.page).toHaveURL(/\/payroll\/employees\/[0-9a-f-]{36}\/setup\/bank$/);
  }

  protected async submitEmployee({
    firstName,
    lastName,
    legalSex,
    bornOn,
    socialInsuranceNumber,
    foreigner,
  }: EmployeeData): Promise<void> {
    await this.openEmployees();

    await this.click(testIds.employees.add);

    await expect(this.page).toHaveURL(/\/payroll\/employees\/new$/);

    await this.page.getByTestId(testIds.employees.firstName).fill(firstName);
    await this.page.getByTestId(testIds.employees.lastName).fill(lastName);

    await this.click(testIds.employees.legalSex);
    await this.click(`${testIds.employees.legalSex}-${legalSex}`);

    await this.page.getByTestId(testIds.employees.bornOn).fill(bornOn);
    await this.page
      .getByTestId(testIds.employees.socialInsuranceNumber)
      .fill(socialInsuranceNumber);

    if (foreigner !== undefined) {
      const { nationality, residenceCategory } = foreigner;

      await this.page
        .getByTestId(testIds.employees.nationality)
        .getByRole("combobox")
        .fill(nationality);
      await this.page.getByRole("option", { name: nationality, exact: true }).click();

      await this.click(testIds.employees.residenceCategory);
      await this.click(`${testIds.employees.residenceCategory}-${residenceCategory}`);
    }

    await this.page.getByTestId(testIds.employees.address).fill("Bahnhofstrasse 1");
    await this.page.getByTestId(testIds.employees.postalCode).fill("8001");
    await this.page.getByTestId(testIds.employees.city).fill("Zürich");

    await this.click(testIds.employees.create);
  }

  async addEmployeeBankRelation({ name, iban }: { name: string; iban: string }): Promise<void> {
    await this.page.getByTestId(testIds.employeeBankRelations.name).fill(name);
    await this.page.getByTestId(testIds.employeeBankRelations.iban).fill(iban);

    await this.click(testIds.employeeBankRelations.create);

    await this.#assertEmploymentStep();
  }

  async skipEmployeeBankRelation(): Promise<void> {
    await this.click(testIds.employees.skip);

    await this.#assertEmploymentStep();
  }

  async addEmployment(employment: { startOn: string; activityRate: string }): Promise<void> {
    await this.submitEmployment(employment);

    await expect(this.page).toHaveURL(/\/setup\/wages$/);
  }

  protected async submitEmployment({
    startOn,
    activityRate,
  }: {
    startOn: string;
    activityRate: string;
  }): Promise<void> {
    await this.page.getByTestId(testIds.employments.startOn).fill(startOn);

    await this.click(testIds.positions.workingTime);
    await this.click(`${testIds.positions.workingTime}-${WorkingTime.STEADY}`);
    await this.page.getByTestId(testIds.positions.activityRate).fill(activityRate);

    await this.click(testIds.employments.create);
  }

  async finishEmployeeLater(): Promise<void> {
    await this.click(testIds.employees.skip);

    await this.#assertReadyStep();
  }

  async addFirstWage({
    wage,
    startOn,
  }: {
    wage: Omit<WageData, "startOn">;
    startOn: string;
  }): Promise<void> {
    await expect(this.page.getByTestId(testIds.wages.startOn)).toHaveValue(startOn);

    await this.#submitWage(wage);

    await this.#assertReadyStep();
  }

  async createEmployee({
    employee,
    bankRelation,
    startOn,
    activityRate,
    wage,
  }: {
    employee: EmployeeData;
    bankRelation?: { name: string; iban: string };
    startOn: string;
    activityRate: string;
    wage: Omit<WageData, "startOn">;
  }): Promise<void> {
    await this.startEmployee(employee);

    await (bankRelation === undefined
      ? this.skipEmployeeBankRelation()
      : this.addEmployeeBankRelation(bankRelation));

    await this.addEmployment({ startOn, activityRate });

    await this.addFirstWage({ wage, startOn });
  }

  async addWage({ wage }: { wage: WageData }): Promise<void> {
    await this.openEmployeeTab({ tab: "wages" });

    await this.click(testIds.wages.add);

    await expect(this.page).toHaveURL(/\/wages\/new$/);

    await this.#submitWage(wage);

    await expect(this.page).toHaveURL(/\/wages$/);
  }

  async assertWages({ names }: { names: string[] }): Promise<void> {
    const wages = this.page.getByTestId(testIds.wages.wage);

    await expect(wages).toHaveCount(names.length, TIMEOUT_AVERAGE);

    for (const name of names) {
      await expect(wages.filter({ hasText: name })).toHaveCount(1);
    }
  }

  async endEmployment({ endOn }: { endOn: string }): Promise<void> {
    await this.openEndEmployment();

    await this.submitEndEmployment({ endOn });

    await expect(this.page).toHaveURL(/\/employments$/);
  }

  protected async openEndEmployment(): Promise<void> {
    await this.openEmployeeTab({ tab: "employments" });

    await this.click(testIds.employments.end);

    await expect(this.page).toHaveURL(/\/employments\/[0-9a-f-]{36}\/end$/);
  }

  protected async submitEndEmployment({ endOn }: { endOn: string }): Promise<void> {
    await this.page.getByTestId(testIds.employments.endOn).fill(endOn);

    await this.click(testIds.employments.submitEnd);
  }

  async deleteEmployee({ lastName }: { lastName: string }): Promise<void> {
    await this.openEmployees();

    await this.#employee({ lastName }).getByTestId(testIds.employees.actions).click();
    await this.click(testIds.employees.delete);
    await this.click(`${testIds.employees.delete}-confirm`);

    await expect(this.#employee({ lastName })).toHaveCount(0, TIMEOUT_AVERAGE);
  }

  async assertEmployees({ lastNames }: { lastNames: string[] }): Promise<void> {
    await this.openEmployees();

    await expect(this.page.getByTestId(testIds.employees.employee)).toHaveCount(
      lastNames.length,
      TIMEOUT_AVERAGE,
    );

    for (const lastName of lastNames) {
      await expect(this.#employee({ lastName })).toBeVisible();
    }
  }

  async #submitWage({
    wageTypeCode,
    unitPrice,
    currency,
    quantity,
    startOn,
  }: WageData): Promise<void> {
    await this.page
      .getByTestId(testIds.wages.wageType)
      .getByRole("combobox")
      .fill(`${wageTypeCode} · `);
    await this.page.getByRole("option").first().click();

    if (currency !== undefined) {
      await this.page.getByTestId(testIds.wages.currency).getByRole("combobox").fill(currency);
      await this.page.getByRole("option").first().click();
    }

    await this.page.getByTestId(testIds.wages.unitPrice).fill(unitPrice);

    if (quantity !== undefined) {
      await this.click(testIds.wages.addQuantity);
      await this.page.getByTestId(testIds.wages.quantity).fill(quantity);
    }

    if (startOn !== undefined) {
      await this.page.getByTestId(testIds.wages.startOn).fill(startOn);
    }

    await this.click(testIds.wages.create);
  }

  async #assertEmploymentStep(): Promise<void> {
    await expect(this.page).toHaveURL(/\/setup\/employment$/);
  }

  async #assertReadyStep(): Promise<void> {
    await expect(this.page).toHaveURL(/\/setup\/ready$/);
    await expect(this.page.getByTestId(`${testIds.employees.ready}-open`)).toBeVisible();
  }

  #employee({ lastName }: { lastName: string }): Locator {
    return this.page.getByTestId(testIds.employees.employee).filter({ hasText: lastName });
  }
}
