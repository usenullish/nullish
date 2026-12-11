import { describe, expect, test } from "bun:test";
import { assertNonNullish } from "@usenullish/nullish-common";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import { BatchStatus, DbSchema } from "@usenullish/nullish-schema/db";
import { OrganizationBatchSummariesHandlers } from "../../../src/api/resources/_organizations+payroll+batch-summaries";
import { ResourceTest } from "./_test-utils";

const LIST_QUERY = "limit=100&offset=0&sort=startOn&direction=asc";

const batches = DbSchema.Payroll.Batches.BatchesSchema;

describe("organization payroll batch summaries", () => {
  const context = ResourceTest.init({ resource: OrganizationBatchSummariesHandlers });

  const path = ({
    organizationId,
    query = LIST_QUERY,
  }: {
    organizationId: string;
    query?: string;
  }) => `/organizations/${organizationId}/payroll/batch-summaries?${query}`;

  const { GetBatchSummariesResponseSchema: schema } = ApiSchema.BatchSummaries;

  const createBatch = async ({
    month,
    status = BatchStatus.OPEN,
  }: {
    month: { startOn: string; endOn: string };
    status?: BatchStatus;
  }): Promise<string> => {
    const [row] = await context.db
      .insert(batches)
      .values({
        organizationId: context.organizationId,
        startOn: new Date(month.startOn),
        endOn: new Date(month.endOn),
        status,
      })
      .returning();
    assertNonNullish(row);
    return row.id;
  };

  const seed = async (): Promise<{ openId: string; closedId: string }> => {
    const closedId = await createBatch({
      month: { startOn: "2026-02-01", endOn: "2026-02-28" },
      status: BatchStatus.CLOSED,
    });
    const openId = await createBatch({ month: { startOn: "2026-03-01", endOn: "2026-03-31" } });

    return { openId, closedId };
  };

  const listIds = async (query: string): Promise<string[]> => {
    const response = await context.request({
      path: path({ organizationId: context.organizationId, query }),
      user: context.owner,
    });

    expect(response.status).toBe(200);

    const { data } = schema.parse(await response.json());

    return data.map(({ batch: { id } }) => id);
  };

  test("answers 401 without a session", async () => {
    const response = await context.request({
      path: path({ organizationId: context.organizationId }),
    });

    expect(response.status).toBe(401);
  });

  test("lists the batches of the organization with their totals, decoded", async () => {
    const { openId, closedId } = await seed();

    const response = await context.request({
      path: path({ organizationId: context.organizationId }),
      user: context.owner,
    });

    expect(response.status).toBe(200);

    const { data } = schema.parse(await response.json());

    expect(data.map(({ batch: { id } }) => id)).toEqual([closedId, openId]);

    const [summary] = data;

    expect(summary?.batch.startOn).toBeInstanceOf(Date);
    expect(summary?.payslips).toEqual({ count: 0, drafts: 0 });
    expect(summary?.baseCurrency).toBe("CHF");
    expect(summary?.totals).toEqual({ gross: 0n, toPay: 0n });
  });

  test("filters the open batches", async () => {
    const { openId } = await seed();

    expect(await listIds(`${LIST_QUERY}&status=open`)).toEqual([openId]);
  });

  test("filters the closed batches", async () => {
    const { closedId } = await seed();

    expect(await listIds(`${LIST_QUERY}&status=closed`)).toEqual([closedId]);
  });

  test("lists nothing for an organization without batches", async () => {
    expect(await listIds(LIST_QUERY)).toEqual([]);
  });

  test("lists nothing to a user outside the organization", async () => {
    await seed();

    const response = await context.request({
      path: path({ organizationId: context.organizationId }),
      user: context.outsider,
    });

    expect(response.status).toBe(200);

    const { data } = schema.parse(await response.json());

    expect(data).toEqual([]);
  });

  test("answers 400 for an unknown status", async () => {
    const response = await context.request({
      path: path({
        organizationId: context.organizationId,
        query: `${LIST_QUERY}&status=unknown`,
      }),
      user: context.owner,
    });

    expect(response.status).toBe(400);
  });

  test("answers 400 for an unknown sort field", async () => {
    const response = await context.request({
      path: path({
        organizationId: context.organizationId,
        query: "limit=100&offset=0&sort=unknown&direction=asc",
      }),
      user: context.owner,
    });

    expect(response.status).toBe(400);
  });

  test("answers 400 without the list query", async () => {
    const response = await context.request({
      path: path({ organizationId: context.organizationId, query: "" }),
      user: context.owner,
    });

    expect(response.status).toBe(400);
  });

  test("answers 400 for an invalid organization id", async () => {
    const response = await context.request({
      path: path({ organizationId: "not-a-uuid" }),
      user: context.owner,
    });

    expect(response.status).toBe(400);
  });
});
