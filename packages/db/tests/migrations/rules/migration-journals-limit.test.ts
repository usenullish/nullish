import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { envDbUrl } from "@usenullish/nullish-env";
import { MigrationDatasetType } from "@usenullish/nullish-schema/db";
import {
  causeMessage,
  createMigration,
  createOrganization,
  migrationDatasets,
  resetDb,
  seedUsers,
} from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const LIMIT = 50;

describe("check_migration_journals_limit", () => {
  let organizationId: string;
  let migrationId: string;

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
    migrationId = await createMigration(db, organizationId);
  });

  const insertDatasets = ({
    count,
    type = MigrationDatasetType.JOURNAL,
    ...rest
  }: {
    count: number;
    type?: MigrationDatasetType;
    migrationId: string;
  }) =>
    db.insert(migrationDatasets).values(
      Array.from({ length: count }, (_, i) => ({
        organizationId,
        type,
        name: `${type}-${i}.xlsx`,
        data: [],
        ...rest,
      })),
    );

  const countDatasets = async (id: string): Promise<number> =>
    (
      await db
        .select({ id: migrationDatasets.id })
        .from(migrationDatasets)
        .where(eq(migrationDatasets.migrationId, id))
    ).length;

  test("accepts a migration with as many journals as the limit", async () => {
    await insertDatasets({ migrationId, count: LIMIT });

    expect(await countDatasets(migrationId)).toBe(LIMIT);
  });

  test("rejects a journal beyond the limit", async () => {
    await insertDatasets({ migrationId, count: LIMIT });

    const error = await insertDatasets({ migrationId, count: 1 }).catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("cannot have more than 50 journals");
    expect(await countDatasets(migrationId)).toBe(LIMIT);
  });

  test("rejects a single insert crossing the limit", async () => {
    const error = await insertDatasets({ migrationId, count: LIMIT + 1 }).catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("cannot have more than 50 journals");
    expect(await countDatasets(migrationId)).toBe(0);
  });

  test("does not count the datasets of other types", async () => {
    await insertDatasets({ migrationId, count: 1, type: MigrationDatasetType.ACCOUNTS });
    await insertDatasets({ migrationId, count: LIMIT });
    await insertDatasets({ migrationId, count: 1, type: MigrationDatasetType.CLIENTS });

    expect(await countDatasets(migrationId)).toBe(LIMIT + 2);
  });

  test("counts the journals of each migration separately", async () => {
    await insertDatasets({ migrationId, count: LIMIT });
    const otherMigrationId = await createMigration(db, organizationId);

    await insertDatasets({ migrationId: otherMigrationId, count: 1 });

    expect(await countDatasets(otherMigrationId)).toBe(1);
  });
});
