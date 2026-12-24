import {
  assertArrayAtMostOne,
  type Option,
  type Result,
  safeExec,
  tryCatch,
} from "@usenullish/nullish-common";
import { and, eq, getColumns, type SQL } from "drizzle-orm";
import { type AnyPgColumn, type AnyPgTable } from "drizzle-orm/pg-core";
import * as z from "zod";
import { type DbListResult, type DbStoreInitArgs } from "../store";
import { countMany, DbUserStreamContext, selectMany } from "@usenullish/nullish-db";
import { type QueryArgs, queryArgsSchema, type QueryCount } from "@usenullish/nullish-schema/db";
import { parseCount, parseFilters, parseQueryArgs } from "../_query/helpers";
import type { DbRecordsFilters, DbRecordsSortField } from "./records";

export abstract class DbReadonlyRecords<
  TPrimaryKey extends string,
  TTable extends AnyPgTable & Record<TPrimaryKey, AnyPgColumn>,
> extends DbUserStreamContext {
  readonly #table: TTable;
  readonly #pKey: TPrimaryKey;

  readonly #queryArgsSchema: ReturnType<
    typeof queryArgsSchema<[DbRecordsSortField<TTable>, ...DbRecordsSortField<TTable>[]]>
  >;

  protected constructor({
    table,
    pKey,
    ...rest
  }: DbStoreInitArgs & {
    table: TTable;
    pKey: TPrimaryKey;
  }) {
    super(rest);

    this.#table = table;
    this.#pKey = pKey;

    // Cast string[] to [string, ...string[]]
    const fields = Object.keys(getColumns(table)) as [
      DbRecordsSortField<TTable>,
      ...DbRecordsSortField<TTable>[],
    ];
    this.#queryArgsSchema = queryArgsSchema(fields);
  }

  protected get _table(): TTable {
    return this.#table;
  }

  protected get _pKey(): TPrimaryKey {
    return this.#pKey;
  }

  protected async _queryOneByPKey<PKey, T>({
    pKey,
    schema,
  }: {
    pKey: PKey;
    schema: z.ZodType<T>;
  }): Promise<Result<Option<T>>> {
    return this._queryOne({ schema, where: eq(this._table[this._pKey], pKey) });
  }

  protected async _queryOne<T>({
    schema,
    where,
  }: {
    schema: z.ZodType<T>;
    where?: SQL;
  }): Promise<Result<Option<T>>> {
    const result = await this._query({
      schema,
      where,
      // assertArrayAtMostOne exists specifically to catch a data-integrity bug
      // and limit: 1 would silently truncate to the first row and hide it
      pagination: { limit: 2, offset: 0 },
      sort: {
        field: this._pKey as unknown as DbRecordsSortField<TTable>,
        direction: "asc",
      },
    });

    if (result.status === "error") {
      return result;
    }

    const {
      result: { data },
    } = result;

    return await safeExec(async (): Promise<Result<Option<T>>> => {
      assertArrayAtMostOne(data);
      return { status: "success", result: data[0] };
    });
  }

  protected async _query<T, TFilters = never>({
    pagination,
    sort,
    count,
    where,
    filters,
    ...rest
  }: {
    schema: z.ZodType<T>;
    where?: SQL;
    filters?: DbRecordsFilters<TFilters>;
    count?: QueryCount;
  } & QueryArgs<DbRecordsSortField<TTable>>): Promise<Result<DbListResult<T>>> {
    return tryCatch(async () => {
      const queryArgs = parseQueryArgs({
        args: { pagination, sort },
        schema: this.#queryArgsSchema,
        table: this.#table,
        pKey: this.#table[this.#pKey],
      });

      const { where: filtersWhere } = parseFilters(filters);

      const { mode: countMode } = parseCount(count);

      return await this._withAuth(async (tx) => {
        const data = await selectMany({
          tx,
          table: this.#table,
          ...queryArgs,
          ...rest,
          where: and(where, filtersWhere),
        });

        if (countMode !== "exact") {
          return { data };
        }

        const total = await countMany({
          tx,
          table: this.#table,
          where: and(where, filtersWhere),
        });

        return { data, pagination: { total } };
      });
    });
  }
}
