import { expect, type Page } from "@playwright/test";
import { assertNonNullish } from "../../packages/common/src/asserts/nullish";
import type { Option } from "../../packages/common/src/option";
import { testIds } from "../../packages/client/app/kit/tests/test-ids.constants";
import { EVENTS_URL, TIMEOUT_LONG } from "../_e2e.constants";
import { InvitationPage } from "./invitation.page";

export class MembersStreamPage extends InvitationPage {
  #memberPage: Option<Page>;

  async joinAsNewUser(user: { name: string; email: string; password: string }): Promise<void> {
    const memberPage = await this.acceptAsNewUser(user);

    const connected = memberPage.waitForResponse((response) => EVENTS_URL.test(response.url()));

    await memberPage.reload();

    expect((await connected).ok()).toBeTruthy();

    this.#memberPage = memberPage;
  }

  async removeMember({ email }: { email: string }): Promise<void> {
    await this.page.goto(`${this.organizationPath}/team/members`);

    await this.page
      .getByTestId(testIds.members.member)
      .filter({ hasText: email })
      .getByTestId(testIds.members.actions)
      .click();

    await this.click(testIds.members.delete);
    await this.click(`${testIds.members.delete}-confirm`);
  }

  async assertMemberSentOut(): Promise<void> {
    assertNonNullish(this.#memberPage);

    await expect(this.#memberPage).toHaveURL(/\/orgs$/, TIMEOUT_LONG);
  }
}
