import { expect, type Locator } from "@playwright/test";
import { EmployeesPage } from "./employees.page";
import { testIds } from "../../packages/client/app/kit/tests/test-ids.constants";
import { ExemptionWaiverType } from "../../packages/schema/src/db/constants/contributions";
import { TIMEOUT_AVERAGE } from "../_e2e.constants";

const INSURANCES_URL = /\/payroll\/insurances$/;
const EMPLOYEE_INSURANCES_URL = /\/payroll\/employees\/[0-9a-f-]{36}\/insurances$/;

export class PayrollInsurancesPage extends EmployeesPage {
  async addEmployeeInsurance({ insuranceKey }: { insuranceKey: string }): Promise<void> {
    await this.click(testIds.employeeInsurances.add);
    await this.click(testIds.employeeInsurances.addInsurance);

    await expect(this.page).toHaveURL(/\/insurances\/new$/);

    await this.click(testIds.employeeInsurances.insurance);
    await this.click(`${testIds.employeeInsurances.insurance}-${insuranceKey}`);

    await this.click(testIds.employeeInsurances.create);

    await expect(this.page).toHaveURL(EMPLOYEE_INSURANCES_URL);
  }

  async deleteEmployeeInsurance({ name }: { name: string }): Promise<void> {
    await this.#employeeInsurance({ name }).getByTestId(testIds.employeeInsurances.actions).click();
    await this.click(testIds.employeeInsurances.delete);
    await this.click(`${testIds.employeeInsurances.delete}-confirm`);
  }

  async assertEmployeeInsurances({ names }: { names: string[] }): Promise<void> {
    await expect(this.page.getByTestId(testIds.employeeInsurances.contribution)).toHaveCount(
      names.length,
      TIMEOUT_AVERAGE,
    );

    for (const name of names) {
      await expect(this.#employeeInsurance({ name })).toHaveCount(1);
    }
  }

  async addEmployeePension({
    amount,
    startOn,
  }: {
    amount: string;
    startOn: string;
  }): Promise<void> {
    await this.click(testIds.employeeInsurances.add);
    await this.click(testIds.employeeInsurances.addPension);

    await this.#submitPension({ amount, startOn });

    await expect(this.page).toHaveURL(EMPLOYEE_INSURANCES_URL);
  }

  async editEmployeePension({ amount }: { amount: string }): Promise<void> {
    await this.click(testIds.pensions.actions);
    await this.click(testIds.pensions.edit);

    await expect(this.page).toHaveURL(/\/insurances\/[0-9a-f-]{36}\/edit$/);

    await this.page.getByTestId(testIds.pensions.amount).fill(amount);

    await this.click(testIds.pensions.submit);

    await expect(this.page).toHaveURL(EMPLOYEE_INSURANCES_URL);
  }

  async assertEmployeePension({ amount }: { amount: string }): Promise<void> {
    await expect(this.page.getByTestId(testIds.pensions.pension)).toContainText(
      amount,
      TIMEOUT_AVERAGE,
    );
  }

  async addSmallSalaryWaiver({ startYear }: { startYear: number }): Promise<void> {
    await this.openEmployeeTab({ tab: "exemptions" });

    await this.click(testIds.exemptions.add);

    await expect(this.page).toHaveURL(/\/exemptions\/new$/);

    await this.click(testIds.exemptions.type);
    await this.click(`${testIds.exemptions.type}-${ExemptionWaiverType.SMALL_SALARY}`);

    await this.click(testIds.exemptions.startYear);
    await this.click(`${testIds.exemptions.startYear}-${startYear}`);

    await this.click(testIds.exemptions.submit);

    await expect(this.page).toHaveURL(/\/exemptions$/);
    await expect(this.page.getByTestId(testIds.exemptions.waiver)).toContainText(
      `${startYear}`,
      TIMEOUT_AVERAGE,
    );
  }

  async openInsurances(): Promise<void> {
    await this.page.goto(`${this.organizationPath}/payroll/insurances`);

    await expect(this.page.getByTestId(testIds.insurances.employee).first()).toBeVisible(
      TIMEOUT_AVERAGE,
    );
  }

  async toggleInsurance({
    lastName,
    insuranceKey,
  }: {
    lastName: string;
    insuranceKey: string;
  }): Promise<void> {
    await this.#insurance({ lastName, insuranceKey }).click();
  }

  async saveInsurances(): Promise<void> {
    await this.click(testIds.insurances.save);

    const save = this.page.getByTestId(testIds.insurances.save);

    await expect(save).toBeDisabled(TIMEOUT_AVERAGE);
    await expect(save).toHaveText("Save", TIMEOUT_AVERAGE);
    await expect(save).toBeDisabled(TIMEOUT_AVERAGE);
  }

  async discardInsurances(): Promise<void> {
    await this.click(testIds.insurances.discard);

    await expect(this.page.getByTestId(testIds.insurances.discard)).toBeDisabled(TIMEOUT_AVERAGE);
  }

  async selectInsuranceEmployees({ lastNames }: { lastNames: string[] }): Promise<void> {
    for (const lastName of lastNames) {
      await this.#insuranceEmployee({ lastName }).getByTestId(testIds.insurances.select).click();
    }
  }

  async selectAllInsuranceEmployees(): Promise<void> {
    await this.click(testIds.insurances.selectAll);
  }

  async clearInsuranceSelection(): Promise<void> {
    await this.click(testIds.insurances.moreActions);
    await this.click(testIds.insurances.clearSelection);
  }

  async insureSelection({ insuranceKey }: { insuranceKey: string }): Promise<void> {
    await this.click(testIds.insurances.moreActions);
    await this.click(testIds.insurances.insure);

    await this.#selectInsurance({ insuranceKey });

    await this.click(`${testIds.insurances.insure}-confirm`);

    await expect(this.page.getByTestId(testIds.insurances.selection)).toBeHidden(TIMEOUT_AVERAGE);
  }

  async removeSelection({ insuranceKey }: { insuranceKey: string }): Promise<void> {
    await this.click(testIds.insurances.moreActions);
    await this.click(testIds.insurances.remove);

    await this.#selectInsurance({ insuranceKey });

    await this.click(`${testIds.insurances.remove}-confirm`);

    await expect(this.page.getByTestId(testIds.insurances.selection)).toBeHidden(TIMEOUT_AVERAGE);
  }

  async assertNoInsuranceSelection(): Promise<void> {
    for (const action of [testIds.insurances.insure, testIds.insurances.remove]) {
      await this.click(testIds.insurances.moreActions);
      await this.click(action);

      await expect(this.page.getByTestId(testIds.insurances.selection)).toHaveText(
        "No employee selected.",
        TIMEOUT_AVERAGE,
      );
      await expect(this.page.getByTestId(`${action}-confirm`)).toBeDisabled();

      await this.click(testIds.insurances.cancel);

      await expect(this.page.getByTestId(testIds.insurances.selection)).toBeHidden(TIMEOUT_AVERAGE);
    }
  }

  async addPensionFromInsurances({
    lastName,
    amount,
    startOn,
  }: {
    lastName: string;
    amount: string;
    startOn: string;
  }): Promise<void> {
    await this.#insuranceEmployee({ lastName }).getByTestId(testIds.insurances.pension).click();

    await this.#submitPension({ amount, startOn });

    await expect(this.page).toHaveURL(INSURANCES_URL);
  }

  async assertInsured({
    lastNames,
    insuranceKey,
  }: {
    lastNames: string[];
    insuranceKey: string;
  }): Promise<void> {
    for (const lastName of lastNames) {
      await expect(this.#insurance({ lastName, insuranceKey })).toHaveAttribute(
        "aria-checked",
        "true",
        TIMEOUT_AVERAGE,
      );
    }
  }

  async assertNotInsured({
    lastNames,
    insuranceKey,
  }: {
    lastNames: string[];
    insuranceKey: string;
  }): Promise<void> {
    for (const lastName of lastNames) {
      await expect(this.#insurance({ lastName, insuranceKey })).toHaveAttribute(
        "aria-checked",
        "false",
        TIMEOUT_AVERAGE,
      );
    }
  }

  async #selectInsurance({ insuranceKey }: { insuranceKey: string }): Promise<void> {
    await this.click(testIds.insurances.selectionInsurance);
    await this.click(`${testIds.insurances.selectionInsurance}-${insuranceKey}`);
  }

  async #submitPension({ amount, startOn }: { amount: string; startOn: string }): Promise<void> {
    await expect(this.page).toHaveURL(/\/insurances\/pension\/new$/);

    await this.page.getByTestId(testIds.pensions.amount).fill(amount);
    await this.page.getByTestId(testIds.pensions.startOn).fill(startOn);

    await this.click(testIds.pensions.submit);
  }

  #employeeInsurance({ name }: { name: string }): Locator {
    return this.page.getByTestId(testIds.employeeInsurances.contribution).filter({ hasText: name });
  }

  #insuranceEmployee({ lastName }: { lastName: string }): Locator {
    return this.page.getByTestId(testIds.insurances.employee).filter({ hasText: lastName });
  }

  #insurance({ lastName, insuranceKey }: { lastName: string; insuranceKey: string }): Locator {
    return this.#insuranceEmployee({ lastName }).getByTestId(
      `${testIds.insurances.insurance}-${insuranceKey}`,
    );
  }
}
