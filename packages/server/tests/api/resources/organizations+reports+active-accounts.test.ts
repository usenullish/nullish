import { describe, expect, test } from "bun:test";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import { OrganizationsReportsActiveAccounts } from "../../../src/api/resources/_organizations+reports+active-accounts";
import { createJournalEntry, createPeriod, ResourceTest, type TestUser } from "./_test-utils";

describe("organization active accounts report", () => {
  const context = ResourceTest.init({ resource: OrganizationsReportsActiveAccounts });

  const seed = async () => {
    const { db, organizationId } = context;
    const periodId = await createPeriod({ db, organizationId });

    return { periodId, ...(await createJournalEntry(context)) };
  };

  const list = ({ query, user }: { query: string; user?: TestUser }): Promise<Response> =>
    context.request({
      path: `/organizations/${context.organizationId}/accounting/reports/active-accounts?${query}`,
      user,
    });

  const accountIdsOf = async (response: Response): Promise<string[]> => {
    expect(response.status).toBe(200);

    return ApiSchema.ActiveAccounts.GetActiveAccountsResponseSchema.parse(await response.json())
      .accountIds;
  };

  test("answers 401 without a session", async () => {
    const { periodId } = await seed();

    const response = await list({ query: `periodId=${periodId}` });

    expect(response.status).toBe(401);
  });

  test("lists the accounts with postings in the period", async () => {
    const { periodId, debitAccountId, creditAccountId } = await seed();

    const response = await list({ query: `periodId=${periodId}`, user: context.owner });

    expect((await accountIdsOf(response)).toSorted()).toEqual(
      [debitAccountId, creditAccountId].toSorted(),
    );
  });

  test("lists no account to a user outside the organization", async () => {
    const { periodId } = await seed();

    const response = await list({ query: `periodId=${periodId}`, user: context.outsider });

    expect(await accountIdsOf(response)).toEqual([]);
  });

  test("answers 400 for an invalid period id", async () => {
    const response = await list({ query: "periodId=not-a-uuid", user: context.owner });

    expect(response.status).toBe(400);
  });
});
