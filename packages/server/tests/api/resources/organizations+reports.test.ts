import { describe, expect, test } from "bun:test";
import type * as z from "zod";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import { OrganizationsReports } from "../../../src/api/resources/_organizations+reports";
import { waitFor } from "../../../../engine/tests/_test-utils";
import { createJournalEntry, createPeriod, ResourceTest, type TestUser } from "./_test-utils";

interface ReportRow {
  accountId: string;
  balance: { __bigint__: string };
}

interface ReportCase {
  report: string;
  key: string;
  schema: z.ZodType;
  side: "debitAccountId" | "creditAccountId";
}

const REPORTS: ReportCase[] = [
  {
    report: "account-balances",
    key: "accountBalances",
    schema: ApiSchema.AccountBalances.GetAccountBalancesResponseSchema,
    side: "debitAccountId",
  },
  {
    report: "balance-sheet",
    key: "balanceSheet",
    schema: ApiSchema.BalanceSheet.GetBalanceSheetResponseSchema,
    side: "debitAccountId",
  },
  {
    report: "income-statement",
    key: "incomeStatement",
    schema: ApiSchema.IncomeStatement.GetIncomeStatementResponseSchema,
    side: "creditAccountId",
  },
];

describe("organization ledger reports", () => {
  const context = ResourceTest.init({ resource: OrganizationsReports });

  describe.each(REPORTS)("$report", ({ report, key, schema, side }) => {
    const get = ({
      organizationId = context.organizationId,
      periodId,
      user,
    }: {
      organizationId?: string;
      periodId?: string;
      user?: TestUser;
    }): Promise<Response> =>
      context.request({
        path: `/organizations/${organizationId}/accounting/reports/${report}${
          periodId === undefined ? "" : `?periodId=${periodId}`
        }`,
        user,
      });

    const rowsOf = async (response: Response): Promise<ReportRow[]> => {
      expect(response.status).toBe(200);

      const json = (await response.json()) as Record<string, ReportRow[]>;
      schema.parse(json);

      return json[key] ?? [];
    };

    const seed = async () => {
      const periodId = await createPeriod({
        db: context.db,
        organizationId: context.organizationId,
      });

      return { periodId, ...(await createJournalEntry(context)) };
    };

    test("answers 401 without a session", async () => {
      const { periodId } = await seed();

      const response = await get({ periodId });

      expect(response.status).toBe(401);
    });

    test("reports the account of an entry of the period", async () => {
      const { periodId, [side]: accountId } = await seed();

      const rows = await waitFor(
        async () => await rowsOf(await get({ periodId, user: context.owner })),
        (reported) => reported.some((row) => row.accountId === accountId),
      );

      expect(rows.find((row) => row.accountId === accountId)?.balance.__bigint__).toMatch(
        /^-?1000$/,
      );
    });

    test("reports nothing to a user outside the organization", async () => {
      const { periodId } = await seed();

      await waitFor(
        async () => await rowsOf(await get({ periodId, user: context.owner })),
        (reported) => reported.length > 0,
      );

      expect(await rowsOf(await get({ periodId, user: context.outsider }))).toEqual([]);
    });

    test("answers 400 without a period", async () => {
      const response = await get({ user: context.owner });

      expect(response.status).toBe(400);
    });

    test("answers 400 for an invalid organization id", async () => {
      const response = await get({
        organizationId: "not-a-uuid",
        periodId: crypto.randomUUID(),
        user: context.owner,
      });

      expect(response.status).toBe(400);
    });
  });
});
