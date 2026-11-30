import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { asc, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { assertNonNullish, isNullish } from "@usenullish/nullish-common";
import {
  AccountType,
  DbSchema,
  SystemAccountPurpose,
  VatType,
} from "@usenullish/nullish-schema/db";
import type { Composites } from "@usenullish/nullish-schema/composites";
import {
  deleteProfile,
  findProfileById,
  insertProfile,
  listProfiles,
  updateProfile,
} from "../../../src/billing/_helpers/profiles";
import { envDbUrl } from "@usenullish/nullish-env";
import {
  createBankRelation,
  createClient,
  createOrganization,
  leafAccountId,
  resetDb,
  seedUsers,
  TEST_MISSING_ID,
  TEST_OTHER_USER_ID,
  TEST_USER_ID,
} from "../../_test-utils";

type SelectProfile = Composites["Profiles"]["Select"];
type InsertProfile = Composites["Profiles"]["Insert"];
type UpdateProfile = Composites["Profiles"]["Update"];

const profilesTable = DbSchema.Billing.Profiles.ProfilesSchema;
const settingsTable = DbSchema.Billing.Profiles.ProfileSettingsSchema;
const accountsTable = DbSchema.Billing.Profiles.ProfileAccountsSchema;
const ledgerAccounts = DbSchema.Ledger.Accounts.AccountsSchema;
const vatRates = DbSchema.Core.Vat.VatRatesSchema;

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const createVatRate = async (organizationId: string): Promise<string> => {
  const [row] = await db
    .insert(vatRates)
    .values({
      organizationId,
      code: "UN81",
      type: VatType.NET_RATE_TAX,
      rate: 8.1,
      netRate: 6.2,
      startOn: new Date("2026-01-01"),
    })
    .returning();
  assertNonNullish(row);

  return row.id;
};

describe("billing/_helpers/profiles", () => {
  let orgId: string;
  let clientId: string;
  let incomeAccountId: string;
  let secondIncomeAccountId: string;
  let parentIncomeAccountId: string;
  let expenseAccountId: string;
  let vatRateId: string;
  let bankRelationId: string;

  let otherIncomeAccountId: string;
  let otherVatRateId: string;
  let otherBankRelationId: string;

  const incomeAccount = (accountId: string): InsertProfile["accounts"][number] => ({
    accountId,
    purpose: SystemAccountPurpose.DEFAULT_INCOME,
  });

  const profileValues = (overrides: Partial<InsertProfile> = {}): InsertProfile => ({
    profile: { name: "Standard" },
    settings: { paymentTermDays: 10, vatRateId, bankRelationId },
    accounts: [incomeAccount(incomeAccountId)],
    ...overrides,
  });

  const insertFreshProfile = (overrides: Partial<InsertProfile> = {}): Promise<SelectProfile> =>
    db.transaction((tx) => insertProfile({ tx, clientId, values: profileValues(overrides) }));

  const find = (id: string) => db.transaction((tx) => findProfileById({ tx, id }));

  const selectProfiles = (profileId: string) =>
    db.select().from(profilesTable).where(eq(profilesTable.id, profileId));

  const selectSettings = (profileId: string) =>
    db.select().from(settingsTable).where(eq(settingsTable.profileId, profileId));

  const selectAccounts = (profileId: string) =>
    db.select().from(accountsTable).where(eq(accountsTable.profileId, profileId));

  const rejectedValues: { title: string; overrides: () => Partial<InsertProfile> }[] = [
    { title: "a blank name", overrides: () => ({ profile: { name: "  " } }) },
    {
      title: "a negative payment term",
      overrides: () => ({ settings: { paymentTermDays: -1 } }),
    },
    {
      title: "a VAT rate of another organization",
      overrides: () => ({ settings: { vatRateId: otherVatRateId } }),
    },
    {
      title: "a VAT rate that does not exist",
      overrides: () => ({ settings: { vatRateId: TEST_MISSING_ID } }),
    },
    {
      title: "a bank relation of another organization",
      overrides: () => ({ settings: { bankRelationId: otherBankRelationId } }),
    },
    {
      title: "a bank relation that does not exist",
      overrides: () => ({ settings: { bankRelationId: TEST_MISSING_ID } }),
    },
    {
      title: "an account that is not an income account",
      overrides: () => ({ accounts: [incomeAccount(expenseAccountId)] }),
    },
    {
      title: "an account that has child accounts",
      overrides: () => ({ accounts: [incomeAccount(parentIncomeAccountId)] }),
    },
    {
      title: "an account of another organization",
      overrides: () => ({ accounts: [incomeAccount(otherIncomeAccountId)] }),
    },
    {
      title: "an account that does not exist",
      overrides: () => ({ accounts: [incomeAccount(TEST_MISSING_ID)] }),
    },
    {
      title: "two accounts with the same purpose",
      overrides: () => ({
        accounts: [incomeAccount(incomeAccountId), incomeAccount(secondIncomeAccountId)],
      }),
    },
  ];

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);

    orgId = await createOrganization(db, TEST_USER_ID);
    clientId = await createClient(db, orgId);

    const rows = await db
      .select({
        id: ledgerAccounts.id,
        parentId: ledgerAccounts.parentId,
        type: ledgerAccounts.type,
      })
      .from(ledgerAccounts)
      .where(eq(ledgerAccounts.organizationId, orgId));

    const parentIds = new Set(rows.map(({ parentId }) => parentId));
    const incomes = rows.filter(({ type }) => type === AccountType.INCOME);
    const [firstLeaf, secondLeaf] = incomes.filter(({ id }) => !parentIds.has(id));
    const parent = incomes.find(({ id }) => parentIds.has(id));
    assertNonNullish(firstLeaf);
    assertNonNullish(secondLeaf);
    assertNonNullish(parent);

    incomeAccountId = firstLeaf.id;
    secondIncomeAccountId = secondLeaf.id;
    parentIncomeAccountId = parent.id;
    expenseAccountId = await leafAccountId(db, orgId, AccountType.EXPENSE);
    vatRateId = await createVatRate(orgId);
    bankRelationId = await createBankRelation(db, orgId);

    const otherOrgId = await createOrganization(db, TEST_OTHER_USER_ID);
    otherIncomeAccountId = await leafAccountId(db, otherOrgId, AccountType.INCOME);
    otherVatRateId = await createVatRate(otherOrgId);
    otherBankRelationId = await createBankRelation(db, otherOrgId);
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  describe("insertProfile", () => {
    test("creates a profile with its settings and accounts", async () => {
      const { profile, settings, accounts } = await insertFreshProfile();

      expect(profile.name).toBe("Standard");
      expect(profile.version).toBe(1);

      expect(settings?.profileId).toBe(profile.id);
      expect(settings?.paymentTermDays).toBe(10);
      expect(settings?.vatRateId).toBe(vatRateId);
      expect(settings?.bankRelationId).toBe(bankRelationId);
      expect(settings?.version).toBe(1);

      expect(accounts).toHaveLength(1);
      expect(accounts[0]?.profileId).toBe(profile.id);
      expect(accounts[0]?.accountId).toBe(incomeAccountId);
      expect(accounts[0]?.purpose).toBe(SystemAccountPurpose.DEFAULT_INCOME);
      expect(accounts[0]?.version).toBe(1);
    });

    test("creates a profile without settings and accounts", async () => {
      const { profile, settings, accounts } = await insertFreshProfile({
        settings: null,
        accounts: [],
      });

      expect(settings).toBeNull();
      expect(accounts).toEqual([]);
      expect(await selectProfiles(profile.id)).toHaveLength(1);
      expect(await selectSettings(profile.id)).toEqual([]);
      expect(await selectAccounts(profile.id)).toEqual([]);
    });

    test("creates a profile with settings only", async () => {
      const { profile, settings, accounts } = await insertFreshProfile({ accounts: [] });

      expect(settings?.paymentTermDays).toBe(10);
      expect(accounts).toEqual([]);
      expect(await selectSettings(profile.id)).toHaveLength(1);
      expect(await selectAccounts(profile.id)).toEqual([]);
    });

    test("creates a profile with accounts only", async () => {
      const { profile, settings, accounts } = await insertFreshProfile({ settings: null });

      expect(settings).toBeNull();
      expect(accounts.map(({ accountId }) => accountId)).toEqual([incomeAccountId]);
      expect(await selectSettings(profile.id)).toEqual([]);
      expect(await selectAccounts(profile.id)).toHaveLength(1);
    });

    test("creates empty settings", async () => {
      const { profile, settings } = await insertFreshProfile({ settings: {} });

      assertNonNullish(settings);

      const { profileId, paymentTermDays, vatRateId: rate, bankRelationId: bank } = settings;

      expect({ profileId, paymentTermDays, rate, bank }).toEqual({
        profileId: profile.id,
        paymentTermDays: null,
        rate: null,
        bank: null,
      });
    });

    test("creates settings with a payment term of zero days", async () => {
      const { settings } = await insertFreshProfile({ settings: { paymentTermDays: 0 } });

      expect(settings?.paymentTermDays).toBe(0);
    });

    test("creates settings with only a payment term", async () => {
      const { settings } = await insertFreshProfile({ settings: { paymentTermDays: 60 } });

      expect(settings?.paymentTermDays).toBe(60);
      expect(settings?.vatRateId).toBeNull();
      expect(settings?.bankRelationId).toBeNull();
    });

    test("creates settings with only a VAT rate", async () => {
      const { settings } = await insertFreshProfile({ settings: { vatRateId } });

      expect(settings?.paymentTermDays).toBeNull();
      expect(settings?.vatRateId).toBe(vatRateId);
      expect(settings?.bankRelationId).toBeNull();
    });

    test("creates settings with only a bank relation", async () => {
      const { settings } = await insertFreshProfile({ settings: { bankRelationId } });

      expect(settings?.paymentTermDays).toBeNull();
      expect(settings?.vatRateId).toBeNull();
      expect(settings?.bankRelationId).toBe(bankRelationId);
    });

    test("stores the three records in the organization of the client", async () => {
      const { profile } = await insertFreshProfile();

      const [profileRow] = await selectProfiles(profile.id);
      const [settingsRow] = await selectSettings(profile.id);
      const [accountRow] = await selectAccounts(profile.id);

      expect(profileRow?.organizationId).toBe(orgId);
      expect(profileRow?.clientId).toBe(clientId);
      expect(settingsRow?.organizationId).toBe(orgId);
      expect(accountRow?.organizationId).toBe(orgId);
    });

    test("creates several profiles with the same values for a client", async () => {
      const first = await insertFreshProfile();
      const second = await insertFreshProfile();

      expect(second.profile.id).not.toBe(first.profile.id);
      expect(second.settings?.id).not.toBe(first.settings?.id);
      expect(second.accounts[0]?.id).not.toBe(first.accounts[0]?.id);
      expect(await find(first.profile.id)).toEqual(first);
      expect(await find(second.profile.id)).toEqual(second);
    });

    test("rejects when the client matches nothing", async () => {
      await expect(
        db.transaction((tx) =>
          insertProfile({ tx, clientId: TEST_MISSING_ID, values: profileValues() }),
        ),
      ).rejects.toThrow();
    });

    describe("with rejected values", () => {
      let rejectedClientId: string;

      beforeEach(async () => {
        rejectedClientId = await createClient(db, orgId);
      });

      test.each(rejectedValues)("rejects $title and stores nothing", async ({ overrides }) => {
        await expect(
          db.transaction((tx) =>
            insertProfile({
              tx,
              clientId: rejectedClientId,
              values: profileValues(overrides()),
            }),
          ),
        ).rejects.toThrow();

        const rows = await db
          .select()
          .from(profilesTable)
          .where(eq(profilesTable.clientId, rejectedClientId));

        expect(rows).toEqual([]);
      });
    });
  });

  describe("findProfileById", () => {
    test("returns the profile with its settings and accounts", async () => {
      const created = await insertFreshProfile();

      expect(await find(created.profile.id)).toEqual(created);
    });

    test("returns the profile without settings and accounts", async () => {
      const created = await insertFreshProfile({ settings: null, accounts: [] });

      const found = await find(created.profile.id);

      expect(found?.profile).toEqual(created.profile);
      expect(found?.settings).toBeNull();
      expect(found?.accounts).toEqual([]);
    });

    test("resolves to undefined when the id matches nothing", async () => {
      expect(await find(TEST_MISSING_ID)).toBeUndefined();
    });
  });

  describe("updateProfile", () => {
    let created: SelectProfile;

    const toProfile = ({ name, version }: SelectProfile["profile"]) => ({ name, version });

    const toSettings = (settings: SelectProfile["settings"]) => {
      assertNonNullish(settings);

      const { createdAt: _, updatedAt: __, profileId: ___, ...rest } = settings;

      return rest;
    };

    const toAccount = ({ id, version, accountId, purpose }: SelectProfile["accounts"][number]) => ({
      id,
      version,
      accountId,
      purpose,
    });

    const toValues = ({ profile, settings, accounts }: SelectProfile): UpdateProfile => ({
      profile: toProfile(profile),
      settings: toSettings(settings),
      accounts: accounts.map(toAccount),
    });

    const updateById = ({ profileId, values }: { profileId: string; values: UpdateProfile }) =>
      db.transaction((tx) => updateProfile({ tx, profileId, values }));

    const update = (values: UpdateProfile) => updateById({ profileId: created.profile.id, values });

    beforeEach(async () => {
      created = await insertFreshProfile();
    });

    test("returns what is stored", async () => {
      const updated = await update({
        profile: { ...toProfile(created.profile), name: "60 days" },
        settings: { ...toSettings(created.settings), paymentTermDays: 60 },
        accounts: created.accounts.map((account) => ({
          ...toAccount(account),
          accountId: secondIncomeAccountId,
        })),
      });

      expect(await find(created.profile.id)).toEqual(updated);
    });

    describe("profile", () => {
      test("updates the name and bumps the version", async () => {
        const { profile } = await update({
          ...toValues(created),
          profile: { ...toProfile(created.profile), name: "60 days" },
        });

        expect(profile.id).toBe(created.profile.id);
        expect(profile.name).toBe("60 days");
        expect(profile.version).toBe(2);
      });

      test("keeps the name when it is left out", async () => {
        const { profile } = await update({
          ...toValues(created),
          profile: { version: created.profile.version },
        });

        expect(profile.name).toBe("Standard");
      });

      test("keeps the organization and the client", async () => {
        await update(toValues(created));

        const [row] = await selectProfiles(created.profile.id);

        expect(row?.organizationId).toBe(orgId);
        expect(row?.clientId).toBe(clientId);
      });

      test("rejects a stale version and changes nothing", async () => {
        await expect(
          update({
            ...toValues(created),
            profile: { ...toProfile(created.profile), version: 999 },
          }),
        ).rejects.toThrow();

        expect(await find(created.profile.id)).toEqual(created);
      });

      test("rejects the version that was already updated", async () => {
        await update(toValues(created));

        await expect(update(toValues(created))).rejects.toThrow();
      });

      test("rejects when the id matches nothing", async () => {
        await expect(
          updateById({ profileId: TEST_MISSING_ID, values: toValues(created) }),
        ).rejects.toThrow();
      });
    });

    describe("settings", () => {
      test("sets every setting and bumps the version", async () => {
        const empty = await insertFreshProfile({ settings: {} });

        const { settings } = await updateById({
          profileId: empty.profile.id,
          values: {
            ...toValues(empty),
            settings: {
              ...toSettings(empty.settings),
              paymentTermDays: 60,
              vatRateId,
              bankRelationId,
            },
          },
        });

        expect(settings?.id).toBe(empty.settings?.id);
        expect(settings?.paymentTermDays).toBe(60);
        expect(settings?.vatRateId).toBe(vatRateId);
        expect(settings?.bankRelationId).toBe(bankRelationId);
        expect(settings?.version).toBe(2);
      });

      test.each(["paymentTermDays", "vatRateId", "bankRelationId"] as const)(
        "clears only %s",
        async (key) => {
          const { settings } = await update({
            ...toValues(created),
            settings: { ...toSettings(created.settings), [key]: null },
          });

          assertNonNullish(settings);

          expect(toSettings(settings)).toEqual({
            ...toSettings(created.settings),
            [key]: null,
            version: 2,
          });
        },
      );

      test("keeps the settings that are left out of the update", async () => {
        const { id, version } = toSettings(created.settings);

        const { settings } = await update({
          ...toValues(created),
          settings: { id, version, paymentTermDays: 60 },
        });

        expect(settings?.paymentTermDays).toBe(60);
        expect(settings?.vatRateId).toBe(vatRateId);
        expect(settings?.bankRelationId).toBe(bankRelationId);
      });

      test("adds settings to a profile without any", async () => {
        const empty = await insertFreshProfile({ settings: null });

        const { settings } = await updateById({
          profileId: empty.profile.id,
          values: {
            profile: toProfile(empty.profile),
            settings: { paymentTermDays: 45 },
            accounts: empty.accounts.map(toAccount),
          },
        });

        expect(settings?.profileId).toBe(empty.profile.id);
        expect(settings?.paymentTermDays).toBe(45);
        expect(settings?.version).toBe(1);

        const [row] = await selectSettings(empty.profile.id);

        expect(row?.organizationId).toBe(orgId);
      });

      test("replaces the settings by new ones without an ID", async () => {
        await update({ ...toValues(created), settings: { paymentTermDays: 45 } });

        const rows = await selectSettings(created.profile.id);

        expect(rows).toHaveLength(1);
        expect(rows[0]?.id).not.toBe(created.settings?.id);
        expect(rows[0]?.paymentTermDays).toBe(45);
        expect(rows[0]?.vatRateId).toBeNull();
      });

      test("removes the settings and keeps the accounts", async () => {
        const { settings, accounts } = await update({ ...toValues(created), settings: null });

        expect(settings).toBeNull();
        expect(accounts.map(({ id }) => id)).toEqual(created.accounts.map(({ id }) => id));
        expect(await selectSettings(created.profile.id)).toEqual([]);
      });

      test("accepts no settings for a profile without any", async () => {
        const empty = await insertFreshProfile({ settings: null, accounts: [] });

        const { settings } = await updateById({
          profileId: empty.profile.id,
          values: { profile: toProfile(empty.profile), settings: null, accounts: [] },
        });

        expect(settings).toBeNull();
      });

      test("rejects a stale version and changes nothing", async () => {
        await expect(
          update({
            ...toValues(created),
            profile: { ...toProfile(created.profile), name: "60 days" },
            settings: { ...toSettings(created.settings), version: 999 },
          }),
        ).rejects.toThrow();

        expect(await find(created.profile.id)).toEqual(created);
      });

      test("rejects the settings of another profile and changes nothing", async () => {
        const other = await insertFreshProfile();

        await expect(
          update({ ...toValues(created), settings: toSettings(other.settings) }),
        ).rejects.toThrow();

        expect(await find(created.profile.id)).toEqual(created);
        expect(await find(other.profile.id)).toEqual(other);
      });

      test("rejects settings that do not exist and changes nothing", async () => {
        await expect(
          update({
            ...toValues(created),
            settings: { ...toSettings(created.settings), id: TEST_MISSING_ID },
          }),
        ).rejects.toThrow();

        expect(await find(created.profile.id)).toEqual(created);
      });
    });

    describe("accounts", () => {
      test("updates an account and bumps its version", async () => {
        const { accounts } = await update({
          ...toValues(created),
          accounts: created.accounts.map((account) => ({
            ...toAccount(account),
            accountId: secondIncomeAccountId,
          })),
        });

        expect(accounts).toHaveLength(1);
        expect(accounts[0]?.id).toBe(created.accounts[0]?.id);
        expect(accounts[0]?.accountId).toBe(secondIncomeAccountId);
        expect(accounts[0]?.version).toBe(2);
      });

      test("adds an account to a profile without any", async () => {
        const empty = await insertFreshProfile({ accounts: [] });

        const { accounts } = await updateById({
          profileId: empty.profile.id,
          values: { ...toValues(empty), accounts: [incomeAccount(incomeAccountId)] },
        });

        expect(accounts).toHaveLength(1);
        expect(accounts[0]?.profileId).toBe(empty.profile.id);
        expect(accounts[0]?.accountId).toBe(incomeAccountId);
        expect(accounts[0]?.version).toBe(1);

        const [row] = await selectAccounts(empty.profile.id);

        expect(row?.organizationId).toBe(orgId);
      });

      test("replaces an account by a new one without an ID and with the same purpose", async () => {
        await update({ ...toValues(created), accounts: [incomeAccount(secondIncomeAccountId)] });

        const rows = await selectAccounts(created.profile.id);

        expect(rows).toHaveLength(1);
        expect(rows[0]?.id).not.toBe(created.accounts[0]?.id);
        expect(rows[0]?.accountId).toBe(secondIncomeAccountId);
      });

      test("removes the accounts left out and keeps the settings", async () => {
        const { settings, accounts } = await update({ ...toValues(created), accounts: [] });

        expect(accounts).toEqual([]);
        expect(settings?.id).toBe(created.settings?.id);
        expect(await selectAccounts(created.profile.id)).toEqual([]);
      });

      test("rejects a stale version and changes nothing", async () => {
        await expect(
          update({
            ...toValues(created),
            profile: { ...toProfile(created.profile), name: "60 days" },
            settings: { ...toSettings(created.settings), paymentTermDays: 60 },
            accounts: created.accounts.map((account) => ({ ...toAccount(account), version: 999 })),
          }),
        ).rejects.toThrow();

        expect(await find(created.profile.id)).toEqual(created);
      });

      test("rejects an account of another profile and changes nothing", async () => {
        const other = await insertFreshProfile();

        await expect(
          update({ ...toValues(created), accounts: other.accounts.map(toAccount) }),
        ).rejects.toThrow();

        expect(await find(created.profile.id)).toEqual(created);
        expect(await find(other.profile.id)).toEqual(other);
      });

      test("rejects an account that does not exist and changes nothing", async () => {
        await expect(
          update({
            ...toValues(created),
            accounts: created.accounts.map((account) => ({
              ...toAccount(account),
              id: TEST_MISSING_ID,
            })),
          }),
        ).rejects.toThrow();

        expect(await find(created.profile.id)).toEqual(created);
      });
    });

    test("removes the settings and the accounts together", async () => {
      const { settings, accounts } = await update({
        profile: toProfile(created.profile),
        settings: null,
        accounts: [],
      });

      expect(settings).toBeNull();
      expect(accounts).toEqual([]);
      expect(await selectSettings(created.profile.id)).toEqual([]);
      expect(await selectAccounts(created.profile.id)).toEqual([]);
    });

    test("leaves another profile of the client unchanged", async () => {
      const other = await insertFreshProfile();

      await update({
        profile: { ...toProfile(created.profile), name: "60 days" },
        settings: null,
        accounts: [],
      });

      expect(await find(other.profile.id)).toEqual(other);
    });

    test.each(rejectedValues)(
      "rejects $title on existing records and changes nothing",
      async ({ overrides }) => {
        const { profile, settings, accounts } = overrides();
        const [existingAccount] = created.accounts;
        assertNonNullish(existingAccount);

        const values = toValues(created);

        await expect(
          update({
            profile: { ...toProfile(created.profile), ...profile },
            settings: { ...toSettings(created.settings), ...settings },
            accounts: isNullish(accounts)
              ? values.accounts
              : accounts.map((account, index) =>
                  index === 0 ? { ...toAccount(existingAccount), ...account } : account,
                ),
          }),
        ).rejects.toThrow();

        expect(await find(created.profile.id)).toEqual(created);
      },
    );

    test.each(rejectedValues)(
      "rejects $title on new records and changes nothing",
      async ({ overrides }) => {
        const { profile, ...rest } = overrides();

        await expect(
          update({
            ...toValues(created),
            ...rest,
            profile: { ...toProfile(created.profile), ...profile },
          }),
        ).rejects.toThrow();

        expect(await find(created.profile.id)).toEqual(created);
      },
    );
  });

  describe("deleteProfile", () => {
    test("deletes the profile with its settings and accounts and returns them", async () => {
      const created = await insertFreshProfile();
      const { id: profileId } = created.profile;

      const deleted = await db.transaction((tx) => deleteProfile({ tx, profileId }));

      expect(deleted).toEqual(created);
      expect(await selectProfiles(profileId)).toEqual([]);
      expect(await selectSettings(profileId)).toEqual([]);
      expect(await selectAccounts(profileId)).toEqual([]);
    });

    test("deletes a profile without settings and accounts", async () => {
      const created = await insertFreshProfile({ settings: null, accounts: [] });
      const { id: profileId } = created.profile;

      const deleted = await db.transaction((tx) => deleteProfile({ tx, profileId }));

      expect(deleted).toEqual(created);
      expect(await selectProfiles(profileId)).toEqual([]);
    });

    test("leaves another profile of the client unchanged", async () => {
      const created = await insertFreshProfile();
      const other = await insertFreshProfile();

      await db.transaction((tx) => deleteProfile({ tx, profileId: created.profile.id }));

      expect(await find(other.profile.id)).toEqual(other);
    });

    test("resolves to undefined when the id matches nothing", async () => {
      const deleted = await db.transaction((tx) =>
        deleteProfile({ tx, profileId: TEST_MISSING_ID }),
      );

      expect(deleted).toBeUndefined();
    });
  });

  describe("listProfiles", () => {
    const queryArgs = {
      pagination: { limit: 100, offset: 0 },
      orderBy: [asc(profilesTable.name)],
    };

    let listClientId: string;
    let first: SelectProfile;
    let second: SelectProfile;
    let third: SelectProfile;

    const insertListProfile = (overrides: Partial<InsertProfile>): Promise<SelectProfile> =>
      db.transaction((tx) =>
        insertProfile({ tx, clientId: listClientId, values: profileValues(overrides) }),
      );

    beforeAll(async () => {
      listClientId = await createClient(db, orgId);

      first = await insertListProfile({ profile: { name: "A" } });
      second = await insertListProfile({
        profile: { name: "B" },
        settings: { paymentTermDays: 60 },
        accounts: [],
      });
      third = await insertListProfile({ profile: { name: "C" }, settings: null });
    });

    test("returns every profile of the client with its own settings and accounts", async () => {
      const profiles = await db.transaction((tx) =>
        listProfiles({ tx, clientId: listClientId, ...queryArgs }),
      );

      expect(profiles).toEqual([first, second, third]);
    });

    test("returns nothing for a client without profiles", async () => {
      const emptyClientId = await createClient(db, orgId);

      const profiles = await db.transaction((tx) =>
        listProfiles({ tx, clientId: emptyClientId, ...queryArgs }),
      );

      expect(profiles).toEqual([]);
    });

    test("paginates the profiles", async () => {
      const profiles = await db.transaction((tx) =>
        listProfiles({
          tx,
          clientId: listClientId,
          ...queryArgs,
          pagination: { limit: 1, offset: 1 },
        }),
      );

      expect(profiles).toEqual([second]);
    });
  });
});
