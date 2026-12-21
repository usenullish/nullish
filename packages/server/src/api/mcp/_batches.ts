import { DbCollectionBatches, DbBatches } from "@usenullish/nullish-engine/payroll";
import type { DbCollectionStore } from "@usenullish/nullish-engine";
import { ApiSchema, CommonSchema } from "@usenullish/nullish-schema/server";
import type { Records } from "@usenullish/nullish-schema/records";
import { encodeWithCodecs, nonNullish } from "@usenullish/nullish-common";
import * as z from "zod";
import { toJsonSchema } from "../types/json-response";
import {
  DELETE_TOOL,
  WRITE_TOOL,
  READ_ONLY_TOOL,
  McpTools,
  type McpToolsInitArgs,
  UPDATE_TOOL,
} from "./_tools";

type SelectBatches = Records["Payroll"]["Batches"]["Select"];

export class McpToolsBatches extends McpTools {
  private constructor(args: McpToolsInitArgs) {
    super(args);
  }

  static create(args: McpToolsInitArgs): McpToolsBatches {
    return new this(args);
  }

  override registerReadOnlyTools() {
    this.#registerListBatches();
    this.#registerGetBatch();
  }

  override registerWriteTools() {
    this.#registerCreateBatch();
    this.#registerUpdateBatch();
    this.#registerDeleteBatch();
  }

  #registerListBatches() {
    this.registerTool({
      title: "list_batches",
      annotations: READ_ONLY_TOOL,
      description:
        "Returns the payroll batches of the organization: one per calendar month, draft while its payslips are drafted, issued once they are issued and paid once they are paid.",
      inputSchema: z.strictObject({
        organizationId: ApiSchema.Organizations.OrganizationSchema.shape.id,
        query: CommonSchema.Query.ListQuerySchema,
      }),
      outputSchema: toJsonSchema(ApiSchema.Batches.GetBatchesResponseSchema),
      fn: async ({ organizationId, query }) => {
        const store: DbCollectionStore<SelectBatches, unknown, string> = DbCollectionBatches.create(
          {
            ...this._args,
            foreignKeyId: organizationId,
          },
        );

        const result = await store.list(query);

        return this.mapResult(result, ({ data: batches, pagination }) => ({
          data: batches.map(this.#encodeResponse),
          pagination,
        }));
      },
    });
  }

  #registerGetBatch() {
    this.registerTool({
      title: "get_batch",
      annotations: READ_ONLY_TOOL,
      description: "Returns a payroll batch of the organization by its ID.",
      inputSchema: z.strictObject({
        id: ApiSchema.Batches.GetBatchesRequestSchema.shape.id,
      }),
      outputSchema: toJsonSchema(ApiSchema.Batches.GetBatchResponseSchema),
      fn: async ({ id }) => {
        const result = await DbBatches.create(this._args).find({ pKey: id });

        return this.mapResult(result, (batch) => ({
          batch: nonNullish(batch) ? this.#encodeResponse(batch) : batch,
        }));
      },
    });
  }

  #registerCreateBatch() {
    this.registerTool({
      title: "create_batch",
      annotations: WRITE_TOOL,
      description:
        "Creates a payroll batch of the organization for a calendar month: startOn the first day and endOn the last day of the month (e.g. 2026-03-01 to 2026-03-31). First check for other batches of the same year still in draft (list_batch_summaries with status draft and the year) and tell the user if there are any: the yearly maximums and exemptions do not count drafts. Then generate its payslips with generate_payslips.",
      inputSchema: z.strictObject({
        organizationId: ApiSchema.Organizations.OrganizationSchema.shape.id,
        values: ApiSchema.Batches.CreateBatchRequestSchema,
      }),
      outputSchema: toJsonSchema(ApiSchema.Batches.CreateBatchResponseSchema),
      fn: async ({ organizationId, values }) => {
        const result = await DbCollectionBatches.create({
          ...this._args,
          foreignKeyId: organizationId,
        }).insert({ values });

        return this.mapResult(result, (batch) => ({
          batch: this.#encodeResponse(batch),
        }));
      },
    });
  }

  #registerUpdateBatch() {
    this.registerTool({
      title: "update_batch",
      annotations: UPDATE_TOOL,
      description:
        "Updates a payroll batch of the organization. The current version must be provided for optimistic locking.",
      inputSchema: z.strictObject({
        id: ApiSchema.Batches.GetBatchesRequestSchema.shape.id,
        values: ApiSchema.Batches.UpdateBatchRequestSchema,
      }),
      outputSchema: toJsonSchema(ApiSchema.Batches.UpdateBatchResponseSchema),
      fn: async ({ id, values }) => {
        const result = await DbBatches.create(this._args).update({
          values,
          pKey: id,
        });

        return this.mapResult(result, (batch) => ({
          batch: this.#encodeResponse(batch),
        }));
      },
    });
  }

  #registerDeleteBatch() {
    this.registerTool({
      title: "delete_batch",
      annotations: DELETE_TOOL,
      description:
        "Deletes a payroll batch of the organization with its draft payslips. A batch with an issued payslip cannot be deleted.",
      inputSchema: z.strictObject({
        id: ApiSchema.Batches.GetBatchesRequestSchema.shape.id,
      }),
      outputSchema: toJsonSchema(ApiSchema.Batches.GetBatchResponseSchema),
      fn: async ({ id }) => {
        const result = await DbBatches.create(this._args).delete({
          pKey: id,
        });

        return this.mapResult(result, (batch) => ({
          batch: nonNullish(batch) ? this.#encodeResponse(batch) : batch,
        }));
      },
    });
  }

  #encodeResponse = (batch: SelectBatches) =>
    encodeWithCodecs({
      schema: ApiSchema.Batches.BatchResponseSchema,
      value: batch,
    });
}
