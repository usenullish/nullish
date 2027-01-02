import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import type { Nullable } from "@usenullish/nullish-common";
import { envDbUrl } from "@usenullish/nullish-env";
import { DbSchema } from "@usenullish/nullish-schema/db";
import {
  createOrganization,
  resetDb,
  seedUsers,
  TEST_OTHER_USER_ID,
  TEST_USER_ID,
} from "../../../admin/tests/_test-utils";
import { DbUserStreamContext, type DbUserStreamContextArgs, type Tx } from "../../src";

const organizations = DbSchema.Core.Organizations.OrganizationsSchema;

const client = new BunSQL(envDbUrl(), { max: 1 });
const db = drizzle({ client });

class TestContext extends DbUserStreamContext {
  static create(args: Pick<DbUserStreamContextArgs, "streamId"> = {}): TestContext {
    return new this({ db, userId: TEST_USER_ID, ...args });
  }

  async exec<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
    return await this._withAuthAndStream(fn);
  }
}

const currentStreamId = async (tx: Pick<Tx, "execute">): Promise<unknown> => {
  const [row] = await tx.execute<{ streamId: Nullable<string> }>(
    sql`SELECT core.current_stream_id() AS "streamId"`,
  );

  return row?.streamId;
};

const currentCaller = async (tx: Pick<Tx, "execute">): Promise<unknown> => {
  const [row] = await tx.execute<{ caller: Nullable<string> }>(
    sql`SELECT auth.current_caller() AS "caller"`,
  );

  return row?.caller;
};

describe("DbUserStreamContext", () => {
  let orgId: string;
  let otherOrgId: string;

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);

    orgId = await createOrganization(db, TEST_USER_ID);
    otherOrgId = await createOrganization(db, TEST_OTHER_USER_ID);
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  test("returns the callback's result", async () => {
    const result = await TestContext.create({ streamId: crypto.randomUUID() }).exec(async () => 42);

    expect(result).toBe(42);
  });

  test("sets the stream of the transaction", async () => {
    const streamId = crypto.randomUUID();

    expect(await TestContext.create({ streamId }).exec(currentStreamId)).toBe(streamId);
  });

  test.each([undefined, null])("sets no stream when the id is %p", async (streamId) => {
    expect(await TestContext.create({ streamId }).exec(currentStreamId)).toBeNull();
  });

  test("forgets the stream once the transaction ends", async () => {
    await TestContext.create({ streamId: crypto.randomUUID() }).exec(currentStreamId);

    expect(await currentStreamId(db)).toBeNull();
  });

  test("sets the user as the caller of the transaction", async () => {
    expect(await TestContext.create().exec(currentCaller)).toBe("user");
  });

  test("forgets the caller once the transaction ends", async () => {
    await TestContext.create().exec(currentCaller);

    expect(await currentCaller(db)).toBeNull();
  });

  test("scopes queries to the user via row-level security", async () => {
    const rows = await TestContext.create({ streamId: crypto.randomUUID() }).exec((tx) =>
      tx.select().from(organizations),
    );

    expect(rows.some((row) => row.id === orgId)).toBeTrue();
    expect(rows.some((row) => row.id === otherOrgId)).toBeFalse();
  });
});
