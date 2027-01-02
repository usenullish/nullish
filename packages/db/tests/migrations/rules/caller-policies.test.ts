import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { SQL as BunSQL, CryptoHasher } from "bun";
import { eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import type { Nullable } from "@usenullish/nullish-common";
import {
  ApprovalStatus,
  DbSchema,
  LegalForm,
  MembershipRole,
  MessageRole,
} from "@usenullish/nullish-schema/db";
import { envDbUrl } from "@usenullish/nullish-env";
import {
  approvals,
  causeMessage,
  clients,
  conversations,
  createApproval,
  createClient,
  createOrganization,
  memberships,
  messages,
  organizations,
  resetDb,
  seedUsers,
  TEST_OTHER_USER_ID,
  TEST_USER_ID,
} from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const invitations = DbSchema.Core.Invitations.InvitationsSchema;

type Caller = { caller: Nullable<string>; approvalId: Nullable<string> };

const asCaller = <T>({
  caller,
  approvalId,
  fn,
}: Caller & {
  fn: (tx: Parameters<Parameters<typeof db.transaction>[0]>[0]) => Promise<T>;
}): Promise<T> =>
  db.transaction(async (tx) => {
    await tx.execute(sql`SET LOCAL ROLE authenticated_user`);
    await tx.execute(sql`SELECT auth.set_current_user_id(${TEST_USER_ID})`);
    await tx.execute(sql`SELECT auth.set_current_caller(${caller})`);
    await tx.execute(sql`SELECT chat.set_current_approval_id(${approvalId})`);
    return await fn(tx);
  });

const createAnsweredApproval = async (status: ApprovalStatus): Promise<string> => {
  const approvalId = await createApproval(db);
  await db.update(approvals).set({ status }).where(eq(approvals.id, approvalId));
  return approvalId;
};

describe("caller policies", () => {
  let organizationId: string;
  let clientId: string;

  const readClients = (caller: Caller) =>
    asCaller({
      ...caller,
      fn: (tx) => tx.select().from(clients).where(eq(clients.id, clientId)),
    });

  const insertClient = (caller: Caller) =>
    asCaller({
      ...caller,
      fn: (tx) => tx.insert(clients).values({ organizationId, name: "New client" }).returning(),
    });

  const updateClient = (caller: Caller) =>
    asCaller({
      ...caller,
      fn: (tx) =>
        tx.update(clients).set({ name: "Renamed" }).where(eq(clients.id, clientId)).returning(),
    });

  const deleteClient = (caller: Caller) =>
    asCaller({
      ...caller,
      fn: (tx) => tx.delete(clients).where(eq(clients.id, clientId)).returning(),
    });

  const findClients = () =>
    db.select().from(clients).where(eq(clients.organizationId, organizationId));

  const memberValues = () => ({
    organizationId,
    userId: TEST_OTHER_USER_ID,
    role: MembershipRole.REVIEWER,
  });

  const invitationValues = () => ({
    organizationId,
    email: "invited@test.dev",
    role: MembershipRole.REVIEWER,
    tokenHash: new CryptoHasher("sha256").update(crypto.randomUUID()).digest("hex"),
  });

  const addMember = (caller: Caller) =>
    asCaller({ ...caller, fn: (tx) => tx.insert(memberships).values(memberValues()) });

  const updateOwnMembership = (caller: Caller) =>
    asCaller({
      ...caller,
      fn: (tx) =>
        tx
          .update(memberships)
          .set({ role: MembershipRole.ADMIN })
          .where(eq(memberships.organizationId, organizationId))
          .returning(),
    });

  const deleteOwnMembership = (caller: Caller) =>
    asCaller({
      ...caller,
      fn: (tx) =>
        tx.delete(memberships).where(eq(memberships.organizationId, organizationId)).returning(),
    });

  const invite = (caller: Caller) =>
    asCaller({ ...caller, fn: (tx) => tx.insert(invitations).values(invitationValues()) });

  const deleteInvitations = (caller: Caller) =>
    asCaller({
      ...caller,
      fn: (tx) =>
        tx.delete(invitations).where(eq(invitations.organizationId, organizationId)).returning(),
    });

  const readMemberships = (caller: Caller) =>
    asCaller({
      ...caller,
      fn: (tx) =>
        tx.select().from(memberships).where(eq(memberships.organizationId, organizationId)),
    });

  const readInvitations = (caller: Caller) =>
    asCaller({
      ...caller,
      fn: (tx) =>
        tx.select().from(invitations).where(eq(invitations.organizationId, organizationId)),
    });

  const findMembers = () =>
    db.select().from(memberships).where(eq(memberships.organizationId, organizationId));

  const findInvitations = () =>
    db.select().from(invitations).where(eq(invitations.organizationId, organizationId));

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  beforeEach(async () => {
    organizationId = await createOrganization(db);
    clientId = await createClient(db, organizationId);
  });

  describe.each<[string, () => Promise<Caller>]>([
    ["the user", async () => ({ caller: "user", approvalId: null })],
    [
      "the assistant with a granted approval",
      async () => ({
        caller: "assistant",
        approvalId: await createAnsweredApproval(ApprovalStatus.GRANTED),
      }),
    ],
  ])("%s", (_, createCaller) => {
    let caller: Caller;

    beforeEach(async () => {
      caller = await createCaller();
    });

    test("can read", async () => {
      expect(await readClients(caller)).toHaveLength(1);
    });

    test("can insert", async () => {
      expect(await insertClient(caller)).toHaveLength(1);
    });

    test("can update", async () => {
      const [row] = await updateClient(caller);

      expect(row?.name).toBe("Renamed");
    });

    test("can delete", async () => {
      expect(await deleteClient(caller)).toHaveLength(1);
      expect(await findClients()).toHaveLength(0);
    });

    test("can create an organization", async () => {
      const id = crypto.randomUUID();

      await asCaller({
        ...caller,
        fn: (tx) => tx.insert(organizations).values({ id, name: "New", legalForm: LegalForm.LLC }),
      });

      expect(await db.select().from(organizations).where(eq(organizations.id, id))).toHaveLength(1);
    });

    test("can update the organization", async () => {
      const [row] = await asCaller({
        ...caller,
        fn: (tx) =>
          tx
            .update(organizations)
            .set({ name: "Renamed" })
            .where(eq(organizations.id, organizationId))
            .returning(),
      });

      expect(row?.name).toBe("Renamed");
    });
  });

  describe.each<[string, () => Promise<Caller>]>([
    ["the assistant without an approval", async () => ({ caller: "assistant", approvalId: null })],
    [
      "the assistant with a pending approval",
      async () => ({ caller: "assistant", approvalId: await createApproval(db) }),
    ],
    [
      "the assistant with a denied approval",
      async () => ({
        caller: "assistant",
        approvalId: await createAnsweredApproval(ApprovalStatus.DENIED),
      }),
    ],
    [
      "the assistant with a skipped approval",
      async () => ({
        caller: "assistant",
        approvalId: await createAnsweredApproval(ApprovalStatus.SKIPPED),
      }),
    ],
    ["a missing caller", async () => ({ caller: null, approvalId: null })],
  ])("%s", (_, createCaller) => {
    let caller: Caller;

    beforeEach(async () => {
      caller = await createCaller();
    });

    test("can read", async () => {
      expect(await readClients(caller)).toHaveLength(1);
    });

    test("cannot insert", async () => {
      const error = await insertClient(caller).catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("row-level security policy");
      expect(await findClients()).toHaveLength(1);
    });

    test("cannot update", async () => {
      const error = await updateClient(caller).catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("row-level security policy");

      const [row] = await findClients();
      expect(row?.name).toBe("Test Client");
    });

    test("cannot delete", async () => {
      expect(await deleteClient(caller)).toHaveLength(0);
      expect(await findClients()).toHaveLength(1);
    });

    test("cannot create an organization", async () => {
      const error = await asCaller({
        ...caller,
        fn: (tx) => tx.insert(organizations).values({ name: "New", legalForm: LegalForm.LLC }),
      }).catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("row-level security policy");
    });

    test("cannot update the organization", async () => {
      const error = await asCaller({
        ...caller,
        fn: (tx) =>
          tx
            .update(organizations)
            .set({ name: "Renamed" })
            .where(eq(organizations.id, organizationId)),
      }).catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("row-level security policy");
    });
  });

  describe("members and invitations", () => {
    describe("the user", () => {
      const caller: Caller = { caller: "user", approvalId: null };

      test("can read the membership and the invitations", async () => {
        await db.insert(invitations).values(invitationValues());

        expect(await readMemberships(caller)).toHaveLength(1);
        expect(await readInvitations(caller)).toHaveLength(1);
      });

      test("can add a member", async () => {
        await addMember(caller);

        expect(await findMembers()).toHaveLength(2);
      });

      test("can update a membership", async () => {
        expect(await updateOwnMembership(caller)).toHaveLength(1);
      });

      test("can delete a membership", async () => {
        await db.insert(memberships).values({ ...memberValues(), role: MembershipRole.ADMIN });

        expect(await deleteOwnMembership(caller)).toHaveLength(1);
        expect(await findMembers()).toHaveLength(1);
      });

      test("can invite someone", async () => {
        await invite(caller);

        expect(await findInvitations()).toHaveLength(1);
      });

      test("can delete an invitation", async () => {
        await db.insert(invitations).values(invitationValues());

        expect(await deleteInvitations(caller)).toHaveLength(1);
      });
    });

    describe.each<[string, () => Promise<Caller>]>([
      [
        "the assistant with a granted approval",
        async () => ({
          caller: "assistant",
          approvalId: await createAnsweredApproval(ApprovalStatus.GRANTED),
        }),
      ],
      [
        "the assistant without an approval",
        async () => ({ caller: "assistant", approvalId: null }),
      ],
      ["a missing caller", async () => ({ caller: null, approvalId: null })],
    ])("%s", (_, createCaller) => {
      let caller: Caller;

      beforeEach(async () => {
        caller = await createCaller();
      });

      test("can read the membership and the invitations", async () => {
        await db.insert(invitations).values(invitationValues());

        expect(await readMemberships(caller)).toHaveLength(1);
        expect(await readInvitations(caller)).toHaveLength(1);
      });

      test("cannot add a member", async () => {
        const error = await addMember(caller).catch((e: unknown) => e);

        expect(causeMessage(error)).toContain("row-level security policy");
        expect(await findMembers()).toHaveLength(1);
      });

      test("cannot update a membership", async () => {
        expect(await updateOwnMembership(caller)).toHaveLength(0);
      });

      test("cannot delete a membership", async () => {
        await db.insert(memberships).values({ ...memberValues(), role: MembershipRole.ADMIN });

        expect(await deleteOwnMembership(caller)).toHaveLength(0);
        expect(await findMembers()).toHaveLength(2);
      });

      test("cannot invite someone", async () => {
        const error = await invite(caller).catch((e: unknown) => e);

        expect(causeMessage(error)).toContain("row-level security policy");
        expect(await findInvitations()).toHaveLength(0);
      });

      test("cannot delete an invitation", async () => {
        await db.insert(invitations).values(invitationValues());

        expect(await deleteInvitations(caller)).toHaveLength(0);
        expect(await findInvitations()).toHaveLength(1);
      });
    });
  });

  describe("conversations and messages", () => {
    test.each([["user"], ["assistant"]])("can be written by the %s", async (caller) => {
      const rows = await asCaller({
        caller,
        approvalId: null,
        fn: async (tx) => {
          const conversationId = crypto.randomUUID();

          await tx
            .insert(conversations)
            .values({ id: conversationId, userId: TEST_USER_ID, title: "Conversation" });

          return await tx
            .insert(messages)
            .values({ conversationId, position: 0, role: MessageRole.ASSISTANT })
            .returning();
        },
      });

      expect(rows).toHaveLength(1);
    });
  });

  test("the assistant with a granted approval cannot grant another one", async () => {
    const pendingApprovalId = await createApproval(db);

    const rows = await asCaller({
      caller: "assistant",
      approvalId: await createAnsweredApproval(ApprovalStatus.GRANTED),
      fn: (tx) =>
        tx
          .update(approvals)
          .set({ status: ApprovalStatus.GRANTED })
          .where(eq(approvals.id, pendingApprovalId))
          .returning(),
    });

    expect(rows).toHaveLength(0);
  });

  test("cover every table a user can write to, except the chat", async () => {
    const rows = await db.execute<{ policy: string }>(sql`
      SELECT format('%s.%s %s', p.schemaname, p.tablename, p.cmd) AS policy
      FROM pg_policies p
      WHERE 'authenticated_user' = ANY (p.roles)
        AND p.permissive = 'PERMISSIVE'
        AND p.cmd <> 'SELECT'
        AND p.schemaname <> 'chat'
        AND COALESCE(p.with_check, p.qual) <> 'false'
        AND COALESCE(p.with_check, p.qual) NOT LIKE '%current_caller%'
        AND NOT EXISTS (
          SELECT 1
          FROM pg_policies r
          WHERE r.schemaname = p.schemaname
            AND r.tablename = p.tablename
            AND r.cmd = p.cmd
            AND r.permissive = 'RESTRICTIVE'
            AND COALESCE(r.with_check, r.qual) LIKE '%current_caller%'
        )
    `);

    expect([...rows].map(({ policy }) => policy)).toEqual([]);
  });
});
