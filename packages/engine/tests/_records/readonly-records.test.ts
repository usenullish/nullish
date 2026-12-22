import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import * as z from "zod";
import { and, eq, sql, type SQL } from "drizzle-orm";
import { integer, pgTable, text, uuid } from "drizzle-orm/pg-core";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { InvalidArrayLengthError, nonNullish, notEmptyString } from "@usenullish/nullish-common";
import type { Option, Result } from "@usenullish/nullish-common";
import { DbReadonlyRecords } from "../../src/_records/readonly-records";
import type { DbRecordsFilters, DbRecordsSortField } from "../../src/_records/records";
import { ilikeContains } from "../../src/_query/helpers";
import type { QueryArgs, QueryCount } from "@usenullish/nullish-schema/db";
import type { DbListResult, DbStoreInitArgs } from "../../src/store";
import { envDbUrl } from "@usenullish/nullish-env";

const gadgets = pgTable("test_engine_readonly_records_gadgets", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  rank: integer("rank").notNull().default(0),
  owner: text("owner"),
});

const GadgetSchema = z.object({
  id: z.string(),
  name: z.string(),
  rank: z.number(),
});
type Gadget = z.infer<typeof GadgetSchema>;

const NumberIdSchema = z.object({ id: z.number() });

const USER_ID = "user-00000000-0000-4000-8000-000000000000" as DbStoreInitArgs["userId"];
const INTRUDER_ID = "user-11111111-1111-4111-8111-111111111111" as DbStoreInitArgs["userId"];

const ROW_ID_1 = "11111111-1111-4111-8111-111111111111";
const ROW_ID_2 = "22222222-2222-4222-8222-222222222222";
const ROW_ID_3 = "33333333-3333-4333-8333-333333333333";

const PAGE = { limit: 100, offset: 0 };
const SORT = { field: "name", direction: "asc" } as const;

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const GadgetFiltersSchema = z.strictObject({
  owner: z.string().optional(),
  search: z.string().optional(),
});
type GadgetFilters = z.infer<typeof GadgetFiltersSchema>;

const gadgetFilters = (values: Option<GadgetFilters>): DbRecordsFilters<GadgetFilters> => ({
  values,
  schema: GadgetFiltersSchema,
  where: ({ owner, search }) =>
    and(
      nonNullish(owner) ? eq(gadgets.owner, owner) : undefined,
      notEmptyString(search) ? ilikeContains({ column: gadgets.name, value: search }) : undefined,
    ),
});

class TestReadonlyRecords extends DbReadonlyRecords<"id", typeof gadgets> {
  constructor(args: DbStoreInitArgs) {
    super({ ...args, table: gadgets, pKey: "id" });
  }

  get table(): typeof gadgets {
    return this._table;
  }

  query<T, TFilters = never>(
    args: {
      schema: z.ZodType<T>;
      where?: SQL;
      filters?: DbRecordsFilters<TFilters>;
      count?: QueryCount;
    } & QueryArgs<DbRecordsSortField<typeof gadgets>>,
  ): Promise<Result<DbListResult<T>>> {
    return this._query(args);
  }

  queryOne<T>(args: { schema: z.ZodType<T>; where?: SQL }): Promise<Result<Option<T>>> {
    return this._queryOne(args);
  }

  queryOneByPKey<T>(args: { pKey: unknown; schema: z.ZodType<T> }): Promise<Result<Option<T>>> {
    return this._queryOneByPKey(args);
  }
}

const records = new TestReadonlyRecords({
  db: db as unknown as DbStoreInitArgs["db"],
  userId: USER_ID,
});

const UNREACHABLE_URL = "postgresql://nope:nope@127.0.0.1:1/nope";
const unreachableRecords = (): TestReadonlyRecords =>
  new TestReadonlyRecords({
    db: drizzle({ client: new BunSQL(UNREACHABLE_URL) }) as unknown as DbStoreInitArgs["db"],
    userId: USER_ID,
  });

const seed = async (
  rows: { id?: string; name: string; rank?: number; owner?: string | null }[],
): Promise<void> => {
  await db.insert(gadgets).values(rows);
};

const namesOf = (rows: readonly Gadget[]): string[] => rows.map((row) => row.name).sort();

const namesInOrder = (rows: readonly Gadget[]): string[] => rows.map((row) => row.name);

describe("readonly-records", () => {
  beforeAll(async () => {
    await db.execute(sql`
    CREATE TABLE IF NOT EXISTS test_engine_readonly_records_gadgets (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      name TEXT NOT NULL,
      rank INTEGER NOT NULL DEFAULT 0,
      owner TEXT
      );
  `);

    await db.execute(sql`GRANT USAGE ON SCHEMA public TO authenticated_user;`);
    await db.execute(
      sql`GRANT SELECT ON test_engine_readonly_records_gadgets TO authenticated_user;`,
    );

    await db.execute(
      sql`ALTER TABLE test_engine_readonly_records_gadgets ENABLE ROW LEVEL SECURITY;`,
    );
    await db.execute(
      sql`DROP POLICY IF EXISTS owner_scope ON test_engine_readonly_records_gadgets;`,
    );
    await db.execute(sql`
    CREATE POLICY owner_scope ON test_engine_readonly_records_gadgets
      FOR SELECT
      USING (owner IS NULL OR owner = auth.current_user_id());
  `);
  });

  afterAll(async () => {
    await db.execute(sql`DROP TABLE IF EXISTS test_engine_readonly_records_gadgets;`);
    await client.close();
  });

  beforeEach(async () => {
    await db.execute(sql`TRUNCATE TABLE test_engine_readonly_records_gadgets;`);
  });

  describe("DbReadonlyRecords._table", () => {
    test("exposes the table the store was constructed with", () => {
      expect(records.table).toBe(gadgets);
    });
  });

  describe("DbReadonlyRecords._query", () => {
    test("returns a success Result wrapping every row, parsed through the schema", async () => {
      await seed([{ name: "alpha" }, { name: "beta" }]);

      const result = await records.query({ schema: GadgetSchema, pagination: PAGE, sort: SORT });

      if (result.status === "error") {
        expect(true).toBeFalse();
        return;
      }

      expect(namesOf(result.result.data)).toEqual(["alpha", "beta"]);
    });

    test("threads the where clause into the query", async () => {
      await seed([{ name: "alpha" }, { name: "beta" }]);

      const result = await records.query({
        schema: GadgetSchema,
        where: eq(gadgets.name, "alpha"),
        pagination: PAGE,
        sort: SORT,
      });

      if (result.status === "error") {
        expect(true).toBeFalse();
        return;
      }

      expect(namesOf(result.result.data)).toEqual(["alpha"]);
    });

    test("returns a success Result with an empty array when there are no rows", async () => {
      const result = await records.query({ schema: GadgetSchema, pagination: PAGE, sort: SORT });

      expect(result).toEqual({ status: "success", result: { data: [] } });
    });

    test("returns an error Result (not a throw) when a row fails schema validation", async () => {
      await seed([{ name: "alpha" }]);

      const result = await records.query({ schema: NumberIdSchema, pagination: PAGE, sort: SORT });

      if (result.status === "success") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.err).toBeInstanceOf(z.ZodError);
    });

    test("scopes reads to the store's user id via the auth-scoped transaction", async () => {
      await seed([
        { name: "mine", owner: USER_ID },
        { name: "theirs", owner: INTRUDER_ID },
        { name: "shared", owner: null },
      ]);

      const result = await records.query({ schema: GadgetSchema, pagination: PAGE, sort: SORT });

      if (result.status === "error") {
        expect(true).toBeFalse();
        return;
      }

      expect(namesOf(result.result.data)).toEqual(["mine", "shared"]);
    });

    test("returns an error Result when the transaction cannot be opened", async () => {
      const result = await unreachableRecords().query({
        schema: GadgetSchema,
        pagination: PAGE,
        sort: SORT,
      });

      expect(result.status).toBe("error");
    });

    test("returns an error Result when the underlying select rejects", async () => {
      const result = await records.query({
        schema: GadgetSchema,
        where: sql`name > 42`,
        pagination: PAGE,
        sort: SORT,
      });

      expect(result.status).toBe("error");
    });
  });

  describe("DbReadonlyRecords._query filters", () => {
    const queryWithFilters = (values: Option<GadgetFilters>, where?: SQL) =>
      records.query({
        schema: GadgetSchema,
        pagination: PAGE,
        sort: SORT,
        where,
        filters: gadgetFilters(values),
      });

    test("narrows the rows to the ones matching the filters", async () => {
      await seed([
        { name: "alpha", owner: USER_ID },
        { name: "beta", owner: null },
      ]);

      const result = await queryWithFilters({ owner: USER_ID });

      if (result.status === "error") {
        expect(true).toBeFalse();
        return;
      }

      expect(namesOf(result.result.data)).toEqual(["alpha"]);
    });

    test("combines the filters with the caller's where", async () => {
      await seed([
        { name: "alpha", owner: USER_ID },
        { name: "alpha", owner: null },
        { name: "beta", owner: USER_ID },
      ]);

      const result = await queryWithFilters({ owner: USER_ID }, eq(gadgets.name, "alpha"));

      if (result.status === "error") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.result.data).toHaveLength(1);
    });

    test("returns every row when the filters have no values", async () => {
      await seed([{ name: "alpha" }, { name: "beta" }]);

      const result = await queryWithFilters(undefined);

      if (result.status === "error") {
        expect(true).toBeFalse();
        return;
      }

      expect(namesOf(result.result.data)).toEqual(["alpha", "beta"]);
    });

    test("returns a ZodError Result when the filters do not match their schema", async () => {
      const result = await queryWithFilters({ unknown: "alpha" } as GadgetFilters);

      if (result.status === "success") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.err).toBeInstanceOf(z.ZodError);
    });
  });

  describe("DbReadonlyRecords._query pagination", () => {
    test("returns at most limit rows", async () => {
      await seed([{ name: "alpha" }, { name: "beta" }, { name: "gamma" }]);

      const result = await records.query({
        schema: GadgetSchema,
        pagination: { limit: 2, offset: 0 },
        sort: SORT,
      });

      if (result.status === "error") {
        expect(true).toBeFalse();
        return;
      }

      expect(namesInOrder(result.result.data)).toEqual(["alpha", "beta"]);
    });

    test("skips offset rows", async () => {
      await seed([{ name: "alpha" }, { name: "beta" }, { name: "gamma" }]);

      const result = await records.query({
        schema: GadgetSchema,
        pagination: { limit: 2, offset: 2 },
        sort: SORT,
      });

      if (result.status === "error") {
        expect(true).toBeFalse();
        return;
      }

      expect(namesInOrder(result.result.data)).toEqual(["gamma"]);
    });

    test.each([
      { limit: 0, offset: 0 },
      { limit: 1001, offset: 0 },
      { limit: 10, offset: -1 },
    ])(
      "returns a ZodError Result for the limit $limit and the offset $offset",
      async (pagination) => {
        const result = await records.query({ schema: GadgetSchema, pagination, sort: SORT });

        if (result.status === "success") {
          expect(true).toBeFalse();
          return;
        }

        expect(result.err).toBeInstanceOf(z.ZodError);
      },
    );
  });

  describe("DbReadonlyRecords._query count", () => {
    test("returns no pagination without count", async () => {
      await seed([{ name: "alpha" }]);

      const result = await records.query({ schema: GadgetSchema, pagination: PAGE, sort: SORT });

      if (result.status === "error") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.result.pagination).toBeUndefined();
    });

    test("returns the total of the matching rows beyond the page", async () => {
      await seed([{ name: "alpha" }, { name: "beta" }, { name: "gamma" }]);

      const result = await records.query({
        schema: GadgetSchema,
        pagination: { limit: 2, offset: 0 },
        sort: SORT,
        count: { mode: "exact" },
      });

      if (result.status === "error") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.result.data).toHaveLength(2);
      expect(result.result.pagination).toEqual({ total: 3 });
    });

    test("does not count the rows hidden by the auth scope", async () => {
      await seed([
        { name: "mine", owner: USER_ID },
        { name: "theirs", owner: INTRUDER_ID },
      ]);

      const result = await records.query({
        schema: GadgetSchema,
        pagination: PAGE,
        sort: SORT,
        count: { mode: "exact" },
      });

      if (result.status === "error") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.result.pagination).toEqual({ total: 1 });
    });
  });

  describe("DbReadonlyRecords._query sort", () => {
    test("orders by the given field descending", async () => {
      await seed([
        { name: "first", rank: 1 },
        { name: "third", rank: 3 },
        { name: "second", rank: 2 },
      ]);

      const result = await records.query({
        schema: GadgetSchema,
        pagination: PAGE,
        sort: { field: "rank", direction: "desc" },
      });

      if (result.status === "error") {
        expect(true).toBeFalse();
        return;
      }

      expect(namesInOrder(result.result.data)).toEqual(["third", "second", "first"]);
    });

    test("breaks ties on the sort field by primary key descending", async () => {
      await seed([
        { id: ROW_ID_1, name: "one", rank: 5 },
        { id: ROW_ID_3, name: "three", rank: 5 },
        { id: ROW_ID_2, name: "two", rank: 5 },
      ]);

      const result = await records.query({
        schema: GadgetSchema,
        pagination: PAGE,
        sort: { field: "rank", direction: "asc" },
      });

      if (result.status === "error") {
        expect(true).toBeFalse();
        return;
      }

      expect(namesInOrder(result.result.data)).toEqual(["three", "two", "one"]);
    });

    test("returns a ZodError Result for an unknown sort field", async () => {
      const result = await records.query({
        schema: GadgetSchema,
        pagination: PAGE,
        sort: { field: "createdAt" as never, direction: "asc" },
      });

      if (result.status === "success") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.err).toBeInstanceOf(z.ZodError);
    });
  });

  describe("DbReadonlyRecords._queryOne", () => {
    test("resolves to a success Result holding undefined when nothing matches", async () => {
      const result = await records.queryOne({ schema: GadgetSchema });

      expect(result).toEqual({ status: "success", result: undefined });
    });

    test("resolves to the single matching row", async () => {
      await seed([{ id: ROW_ID_1, name: "alpha", rank: 1 }]);

      const result = await records.queryOne({ schema: GadgetSchema });

      expect(result).toEqual({
        status: "success",
        result: { id: ROW_ID_1, name: "alpha", rank: 1 },
      });
    });

    test("returns an InvalidArrayLengthError when more than one row matches", async () => {
      await seed([{ name: "alpha" }, { name: "beta" }]);

      const result = await records.queryOne({ schema: GadgetSchema });

      if (result.status === "success") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.err).toBeInstanceOf(InvalidArrayLengthError);
    });

    test("propagates a schema-validation failure from the underlying read", async () => {
      await seed([{ name: "alpha" }]);

      const result = await records.queryOne({ schema: NumberIdSchema });

      if (result.status === "success") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.err).toBeInstanceOf(z.ZodError);
    });

    test("propagates a transaction failure from the underlying read", async () => {
      const result = await unreachableRecords().queryOne({ schema: GadgetSchema });

      expect(result.status).toBe("error");
    });

    test("forwards the where clause to the read", async () => {
      await seed([{ name: "alpha" }, { name: "beta" }]);

      const result = await records.queryOne({
        schema: GadgetSchema,
        where: eq(gadgets.name, "beta"),
      });

      if (result.status === "error") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.result?.name).toBe("beta");
    });
  });

  describe("DbReadonlyRecords._queryOneByPKey", () => {
    test("returns the row matching the primary key", async () => {
      await seed([
        { id: ROW_ID_1, name: "alpha", rank: 1 },
        { id: ROW_ID_2, name: "beta", rank: 2 },
      ]);

      const result = await records.queryOneByPKey({ pKey: ROW_ID_1, schema: GadgetSchema });

      expect(result).toEqual({
        status: "success",
        result: { id: ROW_ID_1, name: "alpha", rank: 1 },
      });
    });

    test("resolves to undefined when the primary key matches nothing", async () => {
      await seed([{ id: ROW_ID_1, name: "alpha" }]);

      const result = await records.queryOneByPKey({ pKey: ROW_ID_2, schema: GadgetSchema });

      expect(result).toEqual({ status: "success", result: undefined });
    });

    test("resolves to undefined when the primary key belongs to another user", async () => {
      await seed([{ id: ROW_ID_1, name: "theirs", owner: INTRUDER_ID }]);

      const result = await records.queryOneByPKey({ pKey: ROW_ID_1, schema: GadgetSchema });

      expect(result).toEqual({ status: "success", result: undefined });
    });
  });
});
