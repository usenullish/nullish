import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import type { Nullable } from "@usenullish/nullish-common";
import type { DbCaller } from "@usenullish/nullish-db";
import { envDbUrl } from "@usenullish/nullish-env";
import { ApprovalStatus, CallerType, ClientType } from "@usenullish/nullish-schema/db";
import { approvals, createApproval } from "../../../db/tests/migrations/_test-utils";
import { DbClients, DbCollectionClients } from "../../src/billing/records/clients";
import { createClient, createOrganization, resetDb, seedUsers, TEST_USER_ID } from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const assistant = (approvalId: Nullable<string>): DbCaller => ({
  type: CallerType.ASSISTANT,
  approvalId,
});

describe("caller of the stores", () => {
  let organizationId: string;
  let clientId: string;

  const clientsOf = (caller: DbCaller) =>
    DbCollectionClients.create({ db, userId: TEST_USER_ID, caller, foreignKeyId: organizationId });

  const insertAs = (caller: DbCaller) =>
    clientsOf(caller).insert({ values: { type: ClientType.COMPANY, name: "New" } });

  const deleteAs = (caller: DbCaller) =>
    DbClients.create({ db, userId: TEST_USER_ID, caller }).delete({ pKey: clientId });

  const findClient = () => DbClients.create({ db, userId: TEST_USER_ID }).find({ pKey: clientId });

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  beforeEach(async () => {
    organizationId = await createOrganization(db, TEST_USER_ID);
    clientId = await createClient(db, organizationId);
  });

  test("the user writes", async () => {
    expect((await insertAs({ type: CallerType.USER })).status).toBe("success");
  });

  describe("the assistant without a granted approval", () => {
    test.each<[string, () => Promise<Nullable<string>>]>([
      ["no approval", async () => null],
      ["a pending approval", () => createApproval(db)],
    ])("reads but does not write with %s", async (_, createApprovalId) => {
      const caller = assistant(await createApprovalId());

      const list = await clientsOf(caller).list({
        pagination: { limit: 10, offset: 0 },
        sort: { field: "name", direction: "asc" },
      });
      expect(list.status === "success" && list.result.data).toHaveLength(1);

      expect((await insertAs(caller)).status).toBe("error");

      await deleteAs(caller);
      expect(await findClient()).toMatchObject({ status: "success", result: { id: clientId } });
    });
  });

  test("the assistant writes with a granted approval", async () => {
    const approvalId = await createApproval(db);
    await db
      .update(approvals)
      .set({ status: ApprovalStatus.GRANTED })
      .where(eq(approvals.id, approvalId));

    const caller = assistant(approvalId);

    expect((await insertAs(caller)).status).toBe("success");

    await deleteAs(caller);
    expect(await findClient()).toEqual({ status: "success", result: undefined });
  });
});
