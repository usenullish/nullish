import { expect } from "@playwright/test";
import { type EmployeeData, EmployeesPage } from "./employees.page";
import { SignInPage } from "./sign-in.page";
import { testIds } from "../../packages/client/app/kit/tests/test-ids.constants";
import { assertNonNullish } from "../../packages/common/src/asserts/nullish";
import { TIMEOUT_AVERAGE } from "../_e2e.constants";

export class EmployeesLimitPage extends EmployeesPage {
  #endEmploymentUrl: string | undefined;

  async signIn({ email, password }: { email: string; password: string }): Promise<void> {
    const signInPage = new SignInPage({ page: this.page, context: this.context });

    await signInPage.signIn({ email, password });

    await signInPage.assertSignedIn();
  }

  async openNewEmployee(): Promise<void> {
    await this.page.goto(`${this.organizationPath}/payroll/employees/new`);

    await expect(this.page.getByTestId(testIds.employees.create)).toBeEnabled();
  }

  async assertLimitWarningVisible(): Promise<void> {
    await expect(this.page.getByTestId(testIds.employees.limitReached)).toBeVisible();
  }

  async assertLimitWarningHidden(): Promise<void> {
    await expect(this.page.getByTestId(testIds.employees.limitReached)).toBeHidden();
  }

  async assertEmployeeRefused({
    employee,
    maxEmployees,
  }: {
    employee: EmployeeData;
    maxEmployees: number;
  }): Promise<void> {
    await this.submitEmployee(employee);

    await this.#assertLimitError({ maxEmployees });
  }

  async employ({ startOn }: { startOn: string }): Promise<void> {
    await this.#submitNewEmployment({ startOn });

    await expect(this.page).toHaveURL(/\/employments$/);
  }

  async assertEmploymentRefused({
    startOn,
    maxEmployees,
  }: {
    startOn: string;
    maxEmployees: number;
  }): Promise<void> {
    await this.#submitNewEmployment({ startOn });

    await this.#assertLimitError({ maxEmployees });
  }

  async assertReopeningRefused({
    endOn,
    maxEmployees,
  }: {
    endOn: string;
    maxEmployees: number;
  }): Promise<void> {
    assertNonNullish(this.#endEmploymentUrl);

    await this.page.goto(this.#endEmploymentUrl);

    await this.submitEndEmployment({ endOn });

    await this.#assertLimitError({ maxEmployees });
  }

  protected override async openEndEmployment(): Promise<void> {
    await super.openEndEmployment();

    this.#endEmploymentUrl = this.page.url();
  }

  async #submitNewEmployment({ startOn }: { startOn: string }): Promise<void> {
    await this.page.goto(`${this.page.url()}/employments/new`);

    await this.submitEmployment({ startOn, activityRate: "100" });
  }

  async #assertLimitError({ maxEmployees }: { maxEmployees: number }): Promise<void> {
    await this.click(testIds.toasts.details);

    await expect(
      this.page.getByText(`has reached its limit of ${maxEmployees} employees`).first(),
    ).toBeVisible(TIMEOUT_AVERAGE);
  }
}
