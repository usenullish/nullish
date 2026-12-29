import { test } from "@playwright/test";
import { initTestSuite } from "./_test-suite";
import { MembersStreamPage } from "./page-objects/members-stream.page";

const getMembersStreamPage = initTestSuite(MembersStreamPage);

const member = { name: "E2E Member", email: `e2e-${crypto.randomUUID()}@example.com` };

test("signs up and invites a member", async () => {
  const membersStreamPage = getMembersStreamPage();

  await membersStreamPage.gotoSignUp();

  await membersStreamPage.signUp({
    name: "E2E User",
    email: `e2e-${crypto.randomUUID()}@example.com`,
    password: "e2e-password",
  });

  await membersStreamPage.createOrganization({ name: "E2E Members Stream Organization" });

  await membersStreamPage.invite({ email: member.email });
});

test("opens the organization as the member", async () => {
  const membersStreamPage = getMembersStreamPage();

  await membersStreamPage.joinAsNewUser({ ...member, password: "e2e-password" });
});

test("sends the member out of the organization once removed", async () => {
  const membersStreamPage = getMembersStreamPage();

  await membersStreamPage.removeMember({ email: member.email });

  await membersStreamPage.assertMemberSentOut();
});
