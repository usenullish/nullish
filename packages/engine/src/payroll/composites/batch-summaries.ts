import { DbUserContext } from "@usenullish/nullish-db";
import {
  isArrayAtLeastOne,
  isNullish,
  type Option,
  type Result,
  tryCatch,
} from "@usenullish/nullish-common";
import { DbSchema, queryArgsSchema } from "@usenullish/nullish-schema/db";
import type { Records } from "@usenullish/nullish-schema/records";
import type { Composites } from "@usenullish/nullish-schema/composites";
import { getColumns } from "drizzle-orm";
import type {
  DbCollectionStoreInitArgs,
  DbListResult,
  DbListWithCountArgs,
  DbStoreInitArgs,
} from "../../store";
import { parseCount, parseQueryArgs } from "../../_query/helpers";
import { countBatches, findBatch, listBatches } from "../_helpers/batches";
import { loadBatchSummaries } from "../_helpers/batch-summaries";

type Batch = Records["Payroll"]["Batches"]["Select"];
type BatchSummary = Composites["BatchSummaries"]["Select"];
type FilterBatchSummaries = Composites["BatchSummaries"]["Filter"];

type SelectOrganizations = Records["Core"]["Organizations"]["Select"];

export class DbBatchSummaries extends DbUserContext {
  private constructor(args: DbStoreInitArgs) {
    super(args);
  }

  static create(args: DbStoreInitArgs): DbBatchSummaries {
    return new this(args);
  }

  find({ pKey: id }: { pKey: Batch["id"] }): Promise<Result<Option<BatchSummary>>> {
    return tryCatch(async () => {
      return await this._withAuth<Option<BatchSummary>>(async (tx) => {
        const batch = await findBatch({ tx, id });

        if (isNullish(batch)) {
          return undefined;
        }

        const [summary] = await loadBatchSummaries({
          tx,
          organizationId: batch.organizationId,
          batches: [batch],
        });

        return summary;
      });
    });
  }
}

export class DbCollectionBatchSummaries extends DbUserContext {
  readonly #organizationId: SelectOrganizations["id"];
  readonly #queryArgsSchema = queryArgsSchema(
    Object.keys(getColumns(DbSchema.Payroll.Batches.BatchesSchema)) as [string, ...string[]],
  );

  private constructor(args: DbCollectionStoreInitArgs<SelectOrganizations["id"]>) {
    super(args);

    this.#organizationId = args.foreignKeyId;
  }

  static create(
    args: DbCollectionStoreInitArgs<SelectOrganizations["id"]>,
  ): DbCollectionBatchSummaries {
    return new this(args);
  }

  list({
    pagination,
    sort,
    filters,
    count,
  }: DbListWithCountArgs<string, FilterBatchSummaries>): Promise<
    Result<DbListResult<BatchSummary>>
  > {
    return tryCatch(async () => {
      const queryArgs = parseQueryArgs({
        args: { pagination, sort },
        schema: this.#queryArgsSchema,
        table: DbSchema.Payroll.Batches.BatchesSchema,
        pKey: DbSchema.Payroll.Batches.BatchesSchema.id,
      });

      const { mode: countMode } = parseCount(count);

      const args = { organizationId: this.#organizationId, filters };

      return await this._withAuth<DbListResult<BatchSummary>>(async (tx) => {
        const batches = await listBatches({ tx, ...args, ...queryArgs });

        const data = isArrayAtLeastOne(batches)
          ? await loadBatchSummaries({
              tx,
              organizationId: this.#organizationId,
              batches,
            })
          : [];

        if (countMode !== "exact") {
          return { data };
        }

        const total = await countBatches({ tx, ...args });

        return { data, pagination: { total } };
      });
    });
  }
}
