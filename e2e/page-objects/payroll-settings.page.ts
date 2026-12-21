import { expect, type Locator } from "@playwright/test";
import { OnboardingStepsPage } from "./onboarding-steps.page";
import { testIds } from "../../packages/client/app/kit/tests/test-ids.constants";
import type {
  ContributionPayer,
  OrganizationContribution,
} from "../../packages/schema/src/db/constants/contributions";
import { TIMEOUT_AVERAGE } from "../_e2e.constants";

const CONTRIBUTIONS_URL = /\/payroll\/settings\/contributions$/;

export class PayrollSettingsPage extends OnboardingStepsPage {
  protected get organizationPath(): string {
    const [, organizationId] = /\/orgs\/([^/]+)/.exec(new URL(this.page.url()).pathname) ?? [];

    expect(organizationId).toBeDefined();

    return `/orgs/${organizationId}`;
  }

  async createPayrollContact({
    firstName,
    lastName,
    phone,
  }: {
    firstName: string;
    lastName: string;
    phone: string;
  }): Promise<void> {
    await this.page.goto(
      `${this.organizationPath}/settings/organization/contacts/new?type=payroll`,
    );

    await this.page.getByTestId(testIds.organizationContacts.firstName).fill(firstName);
    await this.page.getByTestId(testIds.organizationContacts.lastName).fill(lastName);
    await this.page.getByTestId(testIds.organizationContacts.phone).fill(phone);

    await this.click(testIds.organizationContacts.submit);

    await expect(this.page).not.toHaveURL(/\/contacts\/new/);
  }

  async createWorkingSchedule({
    weeklyHours,
    description,
  }: {
    weeklyHours: string;
    description: string;
  }): Promise<void> {
    await this.page.goto(`${this.organizationPath}/payroll/employees`);

    await this.click(testIds.workingSchedules.create);

    await expect(this.page).toHaveURL(/\/payroll\/settings\/working-schedules\/new$/);

    await this.page.getByTestId(testIds.workingSchedules.weeklyHours).fill(weeklyHours);
    await this.page.getByTestId(testIds.workingSchedules.description).fill(description);

    await this.click(testIds.workingSchedules.submit);

    await expect(this.page).toHaveURL(/\/payroll\/employees$/);
    await expect(this.page.getByTestId(testIds.employees.add)).toBeVisible(TIMEOUT_AVERAGE);
  }

  async setUpContributions(): Promise<void> {
    await this.page.goto(`${this.organizationPath}/payroll/insurances`);

    await this.click(testIds.contributionRates.setUp);

    await expect(this.page).toHaveURL(CONTRIBUTIONS_URL);
  }

  async createContributionRate({
    contribution,
    payer,
    rate,
    startOn,
    code,
  }: {
    contribution: OrganizationContribution;
    payer: ContributionPayer;
    rate: string;
    startOn: string;
    code?: string;
  }): Promise<void> {
    await this.click(testIds.contributionRates.add);
    await this.click(testIds.contributionRates.addRate);

    await expect(this.page).toHaveURL(/\/payroll\/settings\/contributions\/new$/);

    await this.click(testIds.contributionRates.contribution);
    await this.click(`${testIds.contributionRates.contribution}-${contribution}`);

    await this.click(testIds.contributionRates.payer);
    await this.click(`${testIds.contributionRates.payer}-${payer}`);

    await this.page.getByTestId(testIds.contributionRates.rate).fill(rate);
    await this.page.getByTestId(testIds.contributionRates.startOn).fill(startOn);

    if (code !== undefined) {
      await this.click(testIds.contributionRates.moreOptions);
      await this.page.getByTestId(testIds.contributionRates.code).fill(code);
    }

    await this.click(testIds.contributionRates.submit);

    await expect(this.page).toHaveURL(CONTRIBUTIONS_URL);
  }

  async editContributionRate({ name, rate }: { name: string; rate: string }): Promise<void> {
    await this.#contributionRate({ name }).getByTestId(testIds.contributionRates.actions).click();
    await this.click(testIds.contributionRates.edit);

    await expect(this.page).toHaveURL(/\/payroll\/settings\/contributions\/[0-9a-f-]{36}$/);

    await this.page.getByTestId(testIds.contributionRates.rate).fill(rate);

    await this.click(testIds.contributionRates.submit);

    await expect(this.page).toHaveURL(CONTRIBUTIONS_URL);
  }

  async deleteContributionRate({ name }: { name: string }): Promise<void> {
    await this.#contributionRate({ name }).getByTestId(testIds.contributionRates.actions).click();
    await this.click(testIds.contributionRates.delete);
    await this.click(`${testIds.contributionRates.delete}-confirm`);
  }

  async createAdminCost({ rate, startOn }: { rate: string; startOn: string }): Promise<void> {
    await this.click(testIds.contributionRates.add);
    await this.click(testIds.contributionRates.addAdminCost);

    await expect(this.page).toHaveURL(/\/payroll\/settings\/admin-costs\/new$/);

    await this.page.getByTestId(testIds.adminCosts.rate).fill(rate);
    await this.page.getByTestId(testIds.adminCosts.startOn).fill(startOn);

    await this.click(testIds.adminCosts.submit);

    await expect(this.page).toHaveURL(CONTRIBUTIONS_URL);
  }

  async assertContributionRate({ name, rate }: { name: string; rate: string }): Promise<void> {
    await expect(this.#contributionRate({ name })).toContainText(`${rate} %`, TIMEOUT_AVERAGE);
  }

  async assertContributionRateMaxSalary({
    name,
    maxSalary,
  }: {
    name: string;
    maxSalary: string | RegExp;
  }): Promise<void> {
    await expect(this.#contributionRate({ name }).getByRole("cell").nth(4)).toHaveText(
      maxSalary,
      TIMEOUT_AVERAGE,
    );
  }

  async assertNoContributionRate({ name }: { name: string }): Promise<void> {
    await expect(this.#contributionRate({ name })).toHaveCount(0, TIMEOUT_AVERAGE);
  }

  #contributionRate({ name }: { name: string }): Locator {
    return this.page.getByTestId(testIds.contributionRates.summary).filter({ hasText: name });
  }
}
