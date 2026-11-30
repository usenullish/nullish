import {
  assertArrayAtMostOne,
  assertArrayExactlyOne,
  isArrayEmpty,
  isNullish,
  nonNullish,
  type Option,
} from "@usenullish/nullish-common";
import { type Composites, CompositesSchema } from "@usenullish/nullish-schema/composites";
import { selectMany, type SelectManyFilterArgs, type Tx } from "@usenullish/nullish-db";
import { DbSchema } from "@usenullish/nullish-schema/db";
import { type Records, RecordsSchema } from "@usenullish/nullish-schema/records";
import { and, eq, inArray, ne, notInArray } from "drizzle-orm";
import { EngineError } from "../../errors";
import { getClient } from "./clients";

type SelectClients = Records["Billing"]["Clients"]["Select"];
type SelectRecordProfile = Records["Billing"]["Profiles"]["Select"];

type SelectCompositesProfile = Composites["Profiles"]["Select"];
type InsertCompositesProfile = Composites["Profiles"]["Insert"];
type UpdateCompositesProfile = Composites["Profiles"]["Update"];

type UpdateCompositesSettings = NonNullable<UpdateCompositesProfile["settings"]>;
type UpdatedCompositesSettings = Extract<UpdateCompositesSettings, { id: unknown }>;
type NewCompositesSettings = Exclude<UpdateCompositesSettings, { id: unknown }>;

type UpdateCompositesAccount = UpdateCompositesProfile["accounts"][number];
type UpdatedCompositesAccount = Extract<UpdateCompositesAccount, { id: unknown }>;
type NewCompositesAccount = Exclude<UpdateCompositesAccount, { id: unknown }>;

class InsertProfileError extends EngineError {}
class InsertProfileRecordError extends InsertProfileError {}
class InsertProfileSettingsError extends InsertProfileError {}

export const findProfileById = async ({
  tx,
  id,
}: {
  tx: Tx;
  id: SelectRecordProfile["id"];
}): Promise<Option<SelectCompositesProfile>> => {
  const profiles = await selectMany({
    tx,
    table: DbSchema.Billing.Profiles.ProfilesSchema,
    schema: RecordsSchema.Billing.ProfilesSchema.SelectProfilesSchema,
    where: eq(DbSchema.Billing.Profiles.ProfilesSchema.id, id),
  });

  assertArrayAtMostOne(profiles);

  const [profile] = profiles;

  if (isNullish(profile)) {
    return undefined;
  }

  const settings = await selectMany({
    tx,
    table: DbSchema.Billing.Profiles.ProfileSettingsSchema,
    schema: RecordsSchema.Billing.ProfilesSchema.SelectProfileSettingsSchema,
    where: eq(DbSchema.Billing.Profiles.ProfileSettingsSchema.profileId, profile.id),
  });

  assertArrayAtMostOne(settings);

  const [profileSettings] = settings;

  const accounts = await selectMany({
    tx,
    table: DbSchema.Billing.Profiles.ProfileAccountsSchema,
    schema: RecordsSchema.Billing.ProfilesSchema.SelectProfileAccountsSchema,
    where: eq(DbSchema.Billing.Profiles.ProfileAccountsSchema.profileId, profile.id),
  });

  return CompositesSchema.ProfilesSchema.SelectProfilesSchema.parse({
    profile,
    settings: profileSettings ?? null,
    accounts,
  });
};

export const listProfiles = async ({
  tx,
  clientId,
  ...queryArgs
}: {
  tx: Tx;
  clientId: SelectClients["id"];
} & Required<SelectManyFilterArgs>): Promise<SelectCompositesProfile[]> => {
  const profiles = await selectMany({
    tx,
    table: DbSchema.Billing.Profiles.ProfilesSchema,
    schema: RecordsSchema.Billing.ProfilesSchema.SelectProfilesSchema,
    where: eq(DbSchema.Billing.Profiles.ProfilesSchema.clientId, clientId),
    ...queryArgs,
  });

  if (isArrayEmpty(profiles)) {
    return [];
  }

  const profileIds = profiles.map(({ id }) => id);

  const settings = await selectMany({
    tx,
    table: DbSchema.Billing.Profiles.ProfileSettingsSchema,
    schema: RecordsSchema.Billing.ProfilesSchema.SelectProfileSettingsSchema,
    where: inArray(DbSchema.Billing.Profiles.ProfileSettingsSchema.profileId, profileIds),
  });

  const accounts = await selectMany({
    tx,
    table: DbSchema.Billing.Profiles.ProfileAccountsSchema,
    schema: RecordsSchema.Billing.ProfilesSchema.SelectProfileAccountsSchema,
    where: inArray(DbSchema.Billing.Profiles.ProfileAccountsSchema.profileId, profileIds),
  });

  return profiles.map((profile) => {
    const profileSettings = settings.filter(({ profileId }) => profileId === profile.id);

    assertArrayAtMostOne(profileSettings);

    const [profileSetting] = profileSettings;

    return CompositesSchema.ProfilesSchema.SelectProfilesSchema.parse({
      profile,
      settings: profileSetting ?? null,
      accounts: accounts.filter(({ profileId }) => profileId === profile.id),
    });
  });
};

export const insertProfile = async ({
  tx,
  clientId,
  values: { profile, settings, accounts },
}: {
  tx: Tx;
  clientId: SelectClients["id"];
  values: InsertCompositesProfile;
}): Promise<SelectCompositesProfile> => {
  const { organizationId } = await getClient({ tx, id: clientId });

  const [txProfile] = await tx
    .insert(DbSchema.Billing.Profiles.ProfilesSchema)
    .values({ ...profile, clientId, organizationId })
    .returning();

  if (isNullish(txProfile)) {
    tx.rollback();
    // TypeScript does not infer rollback returns never
    throw new InsertProfileRecordError();
  }

  const { id: profileId } = txProfile;

  const insertSettings = async () => {
    if (isNullish(settings)) {
      return null;
    }

    const [inserted] = await tx
      .insert(DbSchema.Billing.Profiles.ProfileSettingsSchema)
      .values({ ...settings, organizationId, profileId })
      .returning();

    if (isNullish(inserted)) {
      tx.rollback();
      // TypeScript does not infer rollback returns never
      throw new InsertProfileSettingsError();
    }

    return inserted;
  };

  const insertAccounts = async () => {
    if (isArrayEmpty(accounts)) {
      return [];
    }

    // No explicit isNullish+rollback check on purpose: returning() resolves
    // to an array and a rejected insert throws
    return await tx
      .insert(DbSchema.Billing.Profiles.ProfileAccountsSchema)
      .values(accounts.map((account) => ({ ...account, organizationId, profileId })))
      .returning();
  };

  const txSettings = await insertSettings();
  const txAccounts = await insertAccounts();

  return CompositesSchema.ProfilesSchema.SelectProfilesSchema.parse({
    profile: txProfile,
    settings: txSettings,
    accounts: txAccounts,
  });
};

export const updateProfile = async ({
  tx,
  profileId,
  values: { profile, settings, accounts },
}: {
  tx: Tx;
  profileId: SelectRecordProfile["id"];
  values: UpdateCompositesProfile;
}): Promise<SelectCompositesProfile> => {
  const profiles = await tx
    .update(DbSchema.Billing.Profiles.ProfilesSchema)
    .set(profile)
    .where(eq(DbSchema.Billing.Profiles.ProfilesSchema.id, profileId))
    .returning();

  assertArrayExactlyOne(profiles);

  const [txProfile] = profiles;
  const { organizationId } = txProfile;

  const deleteSettings = async () => {
    await tx
      .delete(DbSchema.Billing.Profiles.ProfileSettingsSchema)
      .where(
        and(
          eq(DbSchema.Billing.Profiles.ProfileSettingsSchema.profileId, profileId),
          nonNullish(settings) && "id" in settings
            ? ne(DbSchema.Billing.Profiles.ProfileSettingsSchema.id, settings.id)
            : undefined,
        ),
      );
  };

  const updateSettings = async ({ id, ...settingsValues }: UpdatedCompositesSettings) => {
    const results = await tx
      .update(DbSchema.Billing.Profiles.ProfileSettingsSchema)
      .set(settingsValues)
      .where(
        and(
          eq(DbSchema.Billing.Profiles.ProfileSettingsSchema.id, id),
          eq(DbSchema.Billing.Profiles.ProfileSettingsSchema.profileId, profileId),
        ),
      )
      .returning();

    assertArrayExactlyOne(results);

    const [updated] = results;
    return updated;
  };

  const insertSettings = async (newSettings: NewCompositesSettings) => {
    const results = await tx
      .insert(DbSchema.Billing.Profiles.ProfileSettingsSchema)
      .values({ ...newSettings, organizationId, profileId })
      .returning();

    assertArrayExactlyOne(results);

    const [inserted] = results;
    return inserted;
  };

  const saveSettings = async () => {
    if (isNullish(settings)) {
      return null;
    }

    return "id" in settings ? await updateSettings(settings) : await insertSettings(settings);
  };

  const deleteAccounts = async () => {
    const keptAccountIds = accounts.flatMap((account) => ("id" in account ? [account.id] : []));

    await tx
      .delete(DbSchema.Billing.Profiles.ProfileAccountsSchema)
      .where(
        and(
          eq(DbSchema.Billing.Profiles.ProfileAccountsSchema.profileId, profileId),
          isArrayEmpty(keptAccountIds)
            ? undefined
            : notInArray(DbSchema.Billing.Profiles.ProfileAccountsSchema.id, keptAccountIds),
        ),
      );
  };

  const updateAccount = async ({ id, ...accountValues }: UpdatedCompositesAccount) => {
    const results = await tx
      .update(DbSchema.Billing.Profiles.ProfileAccountsSchema)
      .set(accountValues)
      .where(
        and(
          eq(DbSchema.Billing.Profiles.ProfileAccountsSchema.id, id),
          eq(DbSchema.Billing.Profiles.ProfileAccountsSchema.profileId, profileId),
        ),
      )
      .returning();

    assertArrayExactlyOne(results);

    const [updated] = results;
    return updated;
  };

  const insertAccount = async (account: NewCompositesAccount) => {
    const results = await tx
      .insert(DbSchema.Billing.Profiles.ProfileAccountsSchema)
      .values({ ...account, organizationId, profileId })
      .returning();

    assertArrayExactlyOne(results);

    const [inserted] = results;
    return inserted;
  };

  const updateAccounts = async () => {
    const updatedAccounts = accounts.flatMap((account) => ("id" in account ? [account] : []));

    return await Promise.all(updatedAccounts.map(updateAccount));
  };

  const insertAccounts = async () => {
    const newAccounts = accounts.flatMap((account) => ("id" in account ? [] : [account]));

    return await Promise.all(newAccounts.map(insertAccount));
  };

  await deleteSettings();

  const txSettings = await saveSettings();

  await deleteAccounts();

  const [updatedAccounts, insertedAccounts] = await Promise.all([
    updateAccounts(),
    insertAccounts(),
  ]);

  return CompositesSchema.ProfilesSchema.SelectProfilesSchema.parse({
    profile: txProfile,
    settings: txSettings,
    accounts: [...updatedAccounts, ...insertedAccounts],
  });
};

export const deleteProfile = async ({
  tx,
  profileId,
}: {
  tx: Tx;
  profileId: SelectRecordProfile["id"];
}): Promise<Option<SelectCompositesProfile>> => {
  const profile = await findProfileById({ tx, id: profileId });

  // Note: deleting accounts and settings is cascaded
  const deleted = await tx
    .delete(DbSchema.Billing.Profiles.ProfilesSchema)
    .where(eq(DbSchema.Billing.Profiles.ProfilesSchema.id, profileId))
    .returning({ id: DbSchema.Billing.Profiles.ProfilesSchema.id });

  assertArrayAtMostOne(deleted);

  return isArrayEmpty(deleted) ? undefined : profile;
};
