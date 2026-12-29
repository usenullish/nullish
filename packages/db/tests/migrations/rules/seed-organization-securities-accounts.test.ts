import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { and, eq, inArray, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { envDbUrl } from "@usenullish/nullish-env";
import { assertNonNullish } from "@usenullish/nullish-common";
import { AccountType, LegalForm } from "@usenullish/nullish-schema/db";
import { accountByCode, accounts, createOrganization, resetDb, seedUsers } from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const GROUPS = ["106", "140"];
const SHORT_TERM = ["1060", "1069"];
const LONG_TERM = ["1400", "1409", "1440"];
const CODES = [...GROUPS, ...SHORT_TERM, ...LONG_TERM];

const runSeed = async (): Promise<void> => {
  const [seedPath] = await Array.fromAsync(
    new Bun.Glob("*_seed_organization_securities_accounts/migration.sql").scan({
      cwd: new URL("../../../migrations/", import.meta.url).pathname,
      absolute: true,
    }),
  );
  assertNonNullish(seedPath);

  const seed = await Bun.file(seedPath).text();

  await db.execute(sql.raw(seed));
};

const createOrganizationWithoutSecurities = async ({
  legalForm,
}: { legalForm?: LegalForm } = {}): Promise<string> => {
  const organizationId = await createOrganization(db, { legalForm });

  await db
    .delete(accounts)
    .where(
      and(
        eq(accounts.organizationId, organizationId),
        inArray(accounts.code, [...SHORT_TERM, ...LONG_TERM]),
      ),
    );
  await db
    .delete(accounts)
    .where(and(eq(accounts.organizationId, organizationId), inArray(accounts.code, GROUPS)));

  return organizationId;
};

const securitiesCodes = async (organizationId: string): Promise<string[]> => {
  const rows = await db
    .select({ code: accounts.code })
    .from(accounts)
    .where(and(eq(accounts.organizationId, organizationId), inArray(accounts.code, CODES)));

  return rows.map(({ code }) => code).sort();
};

const listAccounts = (organizationId: string) =>
  db
    .select()
    .from(accounts)
    .where(eq(accounts.organizationId, organizationId))
    .orderBy(accounts.code);

const chart = async (organizationId: string) => {
  const rows = await listAccounts(organizationId);
  const codes = new Map(rows.map(({ id, code }) => [id, code]));

  return rows.map(({ code, type, name, parentId }) => ({
    code,
    type,
    name,
    parentCode: codes.get(parentId ?? ""),
  }));
};

describe("seed_organization_securities_accounts", () => {
  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  test("gives an organization the securities accounts under their group", async () => {
    const organizationId = await createOrganizationWithoutSecurities();

    await runSeed();

    expect(await securitiesCodes(organizationId)).toEqual([...CODES].sort());

    const currentAssets = await accountByCode(db, organizationId, "10");
    const shortTerm = await accountByCode(db, organizationId, "106");
    const securities = await accountByCode(db, organizationId, "1060");

    expect(shortTerm.parentId).toBe(currentAssets.id);
    expect(securities.parentId).toBe(shortTerm.id);
    expect(securities.type).toBe(AccountType.ASSET);
  });

  test.each(Object.values(LegalForm))(
    "gives an existing %s the same chart as a new one",
    async (legalForm) => {
      const existingId = await createOrganizationWithoutSecurities({ legalForm });
      const newId = await createOrganization(db, { legalForm });

      await runSeed();

      expect(await chart(existingId)).toEqual(await chart(newId));
    },
  );

  test("gives each organization its own accounts", async () => {
    const organizationIds = [
      await createOrganizationWithoutSecurities(),
      await createOrganizationWithoutSecurities({ legalForm: LegalForm.SOLE_PROPRIETORSHIP }),
    ];

    await runSeed();

    for (const organizationId of organizationIds) {
      const ids = (await listAccounts(organizationId)).map(({ id }) => id);
      const group = await accountByCode(db, organizationId, "140");
      const securities = await accountByCode(db, organizationId, "1400");

      expect(await securitiesCodes(organizationId)).toEqual([...CODES].sort());
      expect(ids).toContain(group.id);
      expect(securities.parentId).toBe(group.id);
    }
  });

  test("leaves the other accounts of the organization untouched", async () => {
    const organizationId = await createOrganizationWithoutSecurities();
    const before = await listAccounts(organizationId);

    await runSeed();

    const after = await listAccounts(organizationId);

    expect(after.filter(({ code }) => !CODES.includes(code))).toEqual(before);
  });

  test("changes nothing when it runs a second time", async () => {
    const organizationId = await createOrganizationWithoutSecurities();
    await runSeed();
    const before = await listAccounts(organizationId);

    await runSeed();

    expect(await listAccounts(organizationId)).toEqual(before);
  });

  test("adds nothing to an organization which already has both groups", async () => {
    const organizationId = await createOrganizationWithoutSecurities();
    const { id: currentAssetsId } = await accountByCode(db, organizationId, "10");
    const { id: fixedAssetsId } = await accountByCode(db, organizationId, "14");
    await db.insert(accounts).values([
      { organizationId, parentId: currentAssetsId, code: "106", type: AccountType.ASSET },
      { organizationId, parentId: fixedAssetsId, code: "140", type: AccountType.ASSET },
    ]);
    const before = await listAccounts(organizationId);

    await runSeed();

    expect(await listAccounts(organizationId)).toEqual(before);
  });

  test("adds no group under an account without sub-accounts", async () => {
    const organizationId = await createOrganizationWithoutSecurities();
    const { id: tangibleAssetsId } = await accountByCode(db, organizationId, "150");
    await db.delete(accounts).where(eq(accounts.parentId, tangibleAssetsId));
    await db.delete(accounts).where(eq(accounts.id, tangibleAssetsId));

    await runSeed();

    expect(await securitiesCodes(organizationId)).toEqual(["106", ...SHORT_TERM]);
  });

  test("adds no group under an account of another type", async () => {
    const organizationId = await createOrganizationWithoutSecurities();
    const { id: fixedAssetsId } = await accountByCode(db, organizationId, "14");
    await db
      .update(accounts)
      .set({ type: AccountType.EXPENSE })
      .where(eq(accounts.id, fixedAssetsId));

    await runSeed();

    expect(await securitiesCodes(organizationId)).toEqual(["106", ...SHORT_TERM]);
  });

  test("adds nothing under a group the organization already has", async () => {
    const organizationId = await createOrganizationWithoutSecurities();
    const { id: parentId } = await accountByCode(db, organizationId, "10");
    await db
      .insert(accounts)
      .values({ organizationId, parentId, code: "106", type: AccountType.ASSET, name: "ETF" });

    await runSeed();

    expect(await securitiesCodes(organizationId)).toEqual(["106", "140", ...LONG_TERM]);
  });

  test("keeps an account which already uses one of the codes", async () => {
    const organizationId = await createOrganizationWithoutSecurities();
    const { id: parentId } = await accountByCode(db, organizationId, "100");
    await db
      .insert(accounts)
      .values({ organizationId, parentId, code: "1060", type: AccountType.ASSET, name: "ETF" });

    await runSeed();

    const account = await accountByCode(db, organizationId, "1060");

    expect(account.parentId).toBe(parentId);
    expect(await securitiesCodes(organizationId)).toEqual([...CODES].sort());
  });

  test("changes nothing for an organization which has all of them", async () => {
    const organizationId = await createOrganization(db);
    const before = await accountByCode(db, organizationId, "1060");

    await runSeed();

    expect(await accountByCode(db, organizationId, "1060")).toEqual(before);
    expect(await securitiesCodes(organizationId)).toEqual([...CODES].sort());
  });
});
