import { describe, expect, test } from "bun:test";
import { assertNonNullish } from "@usenullish/nullish-common";
import { ApiSchema, CommonSchema } from "@usenullish/nullish-schema/server";
import { BatchStatus, CheckConstraint, DbSchema } from "@usenullish/nullish-schema/db";
import { eq } from "drizzle-orm";
import { BatchesHandlers } from "../../../src/api/resources/_organizations+payroll+batches";
import { ResourceTest, testCreate, testDelete, testGet, testList, testUpdate } from "./_test-utils";

const batches = DbSchema.Payroll.Batches.BatchesSchema;

describe("organization payroll batches", () => {
  const context = ResourceTest.init({ resource: BatchesHandlers });

  const childPath = (organizationId: string): string =>
    `/organizations/${organizationId}/payroll/batches`;

  const seed = async (organizationId: string): Promise<string> => {
    const [row] = await context.db
      .insert(batches)
      .values({
        organizationId,
        startOn: new Date("2026-03-01"),
        endOn: new Date("2026-03-31"),
      })
      .returning();
    assertNonNullish(row);
    return row.id;
  };

  const { GetBatchesResponseSchema: listSchema, GetBatchResponseSchema: schema } =
    ApiSchema.Batches;

  const item = {
    context,
    schema,
    rootPath: "/payroll/batches",
    resourceKey: "batch",
    seed,
  };

  testList({ context, schema: listSchema, childPath, seed });

  testGet(item);

  testCreate({
    context,
    schemas: { list: listSchema, item: schema },
    childPath,
    resourceKey: "batch",
    values: async () => ({
      startOn: { __date__: "2026-02-01" },
      endOn: { __date__: "2026-02-28" },
    }),
    invalid: { startOn: "february" },
  });

  testUpdate({
    ...item,
    values: async () => ({
      startOn: { __date__: "2026-04-01" },
      endOn: { __date__: "2026-04-30" },
    }),
  });

  testDelete(item);

  test("creates a draft batch", async () => {
    const response = await context.request({
      path: childPath(context.organizationId),
      method: "POST",
      user: context.owner,
      body: { startOn: { __date__: "2026-05-01" }, endOn: { __date__: "2026-05-31" } },
    });

    expect(response.status).toBe(201);

    const { batch } = ApiSchema.Batches.CreateBatchResponseSchema.parse(await response.json());

    expect(batch.status).toBe(BatchStatus.DRAFT);
    expect(batch.startOn).toBeInstanceOf(Date);
  });

  test("keeps the status of the batch on update", async () => {
    const id = await seed(context.organizationId);

    const response = await context.request({
      path: `/payroll/batches/${id}`,
      method: "PATCH",
      user: context.owner,
      body: {
        version: 1,
        startOn: { __date__: "2026-06-01" },
        endOn: { __date__: "2026-06-30" },
        status: BatchStatus.ISSUED,
      },
    });

    expect(response.status).toBe(200);

    const { batch } = ApiSchema.Batches.UpdateBatchResponseSchema.parse(await response.json());

    expect(batch.status).toBe(BatchStatus.DRAFT);
    expect(batch.startOn).toEqual(new Date("2026-06-01"));
  });

  test("refuses a batch that does not cover a calendar month", async () => {
    const response = await context.request({
      path: childPath(context.organizationId),
      method: "POST",
      user: context.owner,
      body: { startOn: { __date__: "2026-05-02" }, endOn: { __date__: "2026-05-31" } },
    });

    expect(response.status).toBe(422);

    const { constraint } = CommonSchema.Error.ErrorSchema.parse(await response.json());

    expect(constraint).toBe(CheckConstraint.BATCHES_CALENDAR_MONTH);
    expect(context.consoleError).toHaveBeenCalled();

    const rows = await context.db
      .select()
      .from(batches)
      .where(eq(batches.organizationId, context.organizationId));

    expect(rows).toEqual([]);
  });
});
