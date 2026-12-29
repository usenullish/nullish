import { describe, expect, test } from "bun:test";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import { OrganizationsReportsAccountLedger } from "../../../src/api/resources/_organizations+reports+account-ledger";
import { createJournalEntry, createPeriod, ResourceTest, type TestUser } from "./_test-utils";

const { GetAccountLedgerResponseSchema } = ApiSchema.AccountLedger;

describe("organization account ledger report", () => {
  const context = ResourceTest.init({ resource: OrganizationsReportsAccountLedger });

  const seed = async () => {
    const { db, organizationId } = context;
    const periodId = await createPeriod({ db, organizationId });

    return { periodId, ...(await createJournalEntry(context)) };
  };

  const list = ({
    params,
    sort = "validOn",
    user,
  }: {
    params: Record<string, string>;
    sort?: string;
    user?: TestUser;
  }): Promise<Response> => {
    const query = new URLSearchParams({
      limit: "100",
      offset: "0",
      sort,
      direction: "asc",
      ...params,
    });

    return context.request({
      path: `/organizations/${context.organizationId}/accounting/reports/account-ledger?${query}`,
      user,
    });
  };

  test("answers 401 without a session", async () => {
    const { periodId, debitAccountId: accountId } = await seed();

    const response = await list({ params: { periodId, accountId } });

    expect(response.status).toBe(401);
  });

  test("lists the postings of the account with their totals", async () => {
    const { id, periodId, debitAccountId: accountId } = await seed();

    const response = await list({ params: { periodId, accountId }, user: context.owner });

    expect(response.status).toBe(200);

    const { postings, totals } = GetAccountLedgerResponseSchema.parse(await response.json());

    expect(postings.map(({ journalEntryId, debit }) => ({ journalEntryId, debit }))).toEqual([
      { journalEntryId: id, debit: 1000n },
    ]);
    expect(totals.baseDebit).toBe(1000n);
    expect(totals.baseCredit).toBe(0n);
  });

  test("returns the total of the postings with count=exact", async () => {
    const { periodId, debitAccountId: accountId } = await seed();
    await createJournalEntry(context);

    const response = await list({
      params: { periodId, accountId, limit: "1", count: "exact" },
      user: context.owner,
    });

    expect(response.status).toBe(200);

    const { postings, pagination } = GetAccountLedgerResponseSchema.parse(await response.json());

    expect(postings).toHaveLength(1);
    expect(pagination).toEqual({ total: 2 });
  });

  test("lists the postings matching the filters", async () => {
    const { periodId, debitAccountId: accountId } = await seed();

    const response = await list({
      params: { periodId, accountId, validOnFrom: "2026-07-01" },
      user: context.owner,
    });

    expect(response.status).toBe(200);
    expect(GetAccountLedgerResponseSchema.parse(await response.json()).postings).toEqual([]);
  });

  test("lists no posting to a user outside the organization", async () => {
    const { periodId, debitAccountId: accountId } = await seed();

    const response = await list({ params: { periodId, accountId }, user: context.outsider });

    expect(response.status).toBe(200);
    expect(GetAccountLedgerResponseSchema.parse(await response.json()).postings).toEqual([]);
  });

  test("answers 400 without an account", async () => {
    const { periodId } = await seed();

    const response = await list({ params: { periodId }, user: context.owner });

    expect(response.status).toBe(400);
  });

  test("answers 400 for a sort field the report does not have", async () => {
    const { periodId, debitAccountId: accountId } = await seed();

    const response = await list({
      params: { periodId, accountId },
      sort: "unknown",
      user: context.owner,
    });

    expect(response.status).toBe(400);
  });
});
