import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { DbSchema, MigrationDatasetType } from "@usenullish/nullish-schema/db";
import {
  getDataset,
  getDatasets,
  insertDataset,
  updateDataset,
} from "../../../src/migration/_helpers/datasets";
import { envDbUrl } from "@usenullish/nullish-env";
import {
  createMigration,
  createOrganization,
  resetDb,
  seedUsers,
  TEST_USER_ID,
} from "../../_test-utils";

const datasets = DbSchema.Migration.Datasets.DatasetsSchema;

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const data = [{ reference: "A-1", validOn: { __date__: "2026-01-15" } }];

beforeAll(async () => {
  await resetDb(db);
  await seedUsers(db);
});

afterAll(async () => {
  await resetDb(db);
  await client.close();
});

const insert = ({
  organizationId,
  migrationId,
  type = MigrationDatasetType.JOURNAL,
}: {
  organizationId: string;
  migrationId: string;
  type?: MigrationDatasetType;
}) =>
  db.transaction((tx) =>
    insertDataset({
      tx,
      migration: { id: migrationId, organizationId },
      values: { type, name: "journal-2026.xlsx", data },
    }),
  );

describe("insertDataset", () => {
  let organizationId: string;
  let migrationId: string;

  beforeEach(async () => {
    organizationId = await createOrganization(db, TEST_USER_ID);
    migrationId = await createMigration(db, organizationId, TEST_USER_ID);
  });

  test("inserts and returns the dataset with its data", async () => {
    const dataset = await insert({ organizationId, migrationId });

    expect(dataset.type).toBe(MigrationDatasetType.JOURNAL);
    expect(dataset.name).toBe("journal-2026.xlsx");
    expect(dataset.data).toEqual(data);
  });

  test("attaches the dataset to the migration and its organization", async () => {
    const { id } = await insert({ organizationId, migrationId });

    const [row] = await db.select().from(datasets).where(eq(datasets.id, id));

    expect(row?.migrationId).toBe(migrationId);
    expect(row?.organizationId).toBe(organizationId);
  });
});

describe("getDataset", () => {
  let organizationId: string;
  let migrationId: string;

  beforeEach(async () => {
    organizationId = await createOrganization(db, TEST_USER_ID);
    migrationId = await createMigration(db, organizationId, TEST_USER_ID);
  });

  test("returns the dataset of the migration", async () => {
    const { id } = await insert({ organizationId, migrationId });

    const dataset = await db.transaction((tx) => getDataset({ tx, migrationId, id }));

    expect(dataset.id).toBe(id);
    expect(dataset.data).toEqual(data);
  });

  test("throws for a dataset of another migration", async () => {
    const { id } = await insert({ organizationId, migrationId });
    const otherMigrationId = await createMigration(db, organizationId, TEST_USER_ID);

    expect(
      db.transaction((tx) => getDataset({ tx, migrationId: otherMigrationId, id })),
    ).rejects.toThrow();
  });
});

describe("getDatasets", () => {
  let organizationId: string;
  let migrationId: string;

  beforeEach(async () => {
    organizationId = await createOrganization(db, TEST_USER_ID);
    migrationId = await createMigration(db, organizationId, TEST_USER_ID);
  });

  test("returns every dataset of the migration", async () => {
    const accounts = await insert({
      organizationId,
      migrationId,
      type: MigrationDatasetType.ACCOUNTS,
    });
    const clients = await insert({
      organizationId,
      migrationId,
      type: MigrationDatasetType.CLIENTS,
    });

    const result = await db.transaction((tx) => getDatasets({ tx, migrationId }));

    expect(result.map(({ id }) => id).toSorted()).toEqual([accounts.id, clients.id].toSorted());
  });

  test("leaves out the datasets of other migrations", async () => {
    const otherMigrationId = await createMigration(db, organizationId, TEST_USER_ID);
    await insert({ organizationId, migrationId: otherMigrationId });

    const result = await db.transaction((tx) => getDatasets({ tx, migrationId }));

    expect(result).toHaveLength(0);
  });
});

describe("updateDataset", () => {
  let organizationId: string;
  let migrationId: string;

  beforeEach(async () => {
    organizationId = await createOrganization(db, TEST_USER_ID);
    migrationId = await createMigration(db, organizationId, TEST_USER_ID);
  });

  test("updates the name and the data and returns the dataset", async () => {
    const { id } = await insert({ organizationId, migrationId });

    const newData = [{ reference: "B-2", validOn: { __date__: "2026-02-01" } }];

    const dataset = await db.transaction((tx) =>
      updateDataset({ tx, id, values: { name: "journal-2027.xlsx", data: newData } }),
    );

    expect(dataset.id).toBe(id);
    expect(dataset.name).toBe("journal-2027.xlsx");
    expect(dataset.data).toEqual(newData);
    expect(dataset.version).toBe(2);
  });
});
