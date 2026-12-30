import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  spyOn,
  test,
} from "bun:test";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { assertNonNullish } from "@usenullish/nullish-common";
import {
  DbSchema,
  MigrationDatasetType,
  MigrationProvider,
  MigrationStatus,
} from "@usenullish/nullish-schema/db";
import { envDbUrl } from "@usenullish/nullish-env";
import { createForeignAccountingProvider } from "@usenullish/nullish-migration";
import { UploadDatasetsService } from "../../../src/migration/services/datasets.upload";
import { EngineError } from "../../../src/errors";
import {
  bexioClientsCsv,
  createMigration,
  createOrganization,
  resetDb,
  seedUsers,
  TEST_USER_ID,
} from "../../_test-utils";

const migrations = DbSchema.Migration.Migrations.MigrationsSchema;
const datasets = DbSchema.Migration.Datasets.DatasetsSchema;

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("UploadDatasetsService", () => {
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

  afterEach(() => {
    spyOn(console, "error").mockRestore();
  });

  beforeEach(async () => {
    organizationId = await createOrganization(db, TEST_USER_ID);
    migrationId = await createMigration(db, organizationId, TEST_USER_ID);
  });

  const upload = async ({
    file,
    type,
  }: {
    file: Uint8Array<ArrayBuffer>;
    type: MigrationDatasetType.CLIENTS;
  }) =>
    await UploadDatasetsService.create({
      db,
      userId: TEST_USER_ID,
      migrationId,
    }).upload({
      source: "dataset",
      upload: { file, type, name: "contacts.csv" },
    });

  test("stores the dataset parsed from the file and returns it without its data", async () => {
    const result = await upload({
      file: bexioClientsCsv([{ type: "Firma", name: "Muster AG", city: "Zürich" }]),
      type: MigrationDatasetType.CLIENTS,
    });

    expect(result.status).toBe("success");
    if (result.status !== "success") return;

    expect(result.result).toMatchObject({
      type: MigrationDatasetType.CLIENTS,
      name: "contacts.csv",
    });
    expect(result.result).not.toHaveProperty("data");

    const [row] = await db.select().from(datasets).where(eq(datasets.id, result.result.id));

    expect(row?.organizationId).toBe(organizationId);
    expect(row?.migrationId).toBe(migrationId);
    expect(row?.data).toEqual([
      expect.objectContaining({ type: "company", name: "Muster AG", city: "Zürich", contacts: [] }),
    ]);
  });

  test("returns an EngineError when the file cannot be read", async () => {
    const consoleError = spyOn(console, "error").mockImplementation(() => {});

    const result = await upload({
      file: bexioClientsCsv([{ type: "Unknown", name: "Muster AG" }]),
      type: MigrationDatasetType.CLIENTS,
    });

    expect(result.status).toBe("error");
    if (result.status !== "error") return;

    expect(result.err).toBeInstanceOf(EngineError);
    expect(result.err).toHaveProperty(
      "message",
      "The file contacts.csv could not be read as clients",
    );
    expect(consoleError).toHaveBeenCalled();
  });

  test("returns an EngineError when the migration is no longer a draft", async () => {
    await db
      .update(migrations)
      .set({ status: MigrationStatus.SUCCEEDED })
      .where(eq(migrations.id, migrationId));

    const result = await upload({
      file: bexioClientsCsv([{ type: "Firma", name: "Muster AG" }]),
      type: MigrationDatasetType.CLIENTS,
    });

    expect(result.status).toBe("error");
    if (result.status !== "error") return;

    expect(result.err).toBeInstanceOf(EngineError);
    expect(result.err).toHaveProperty(
      "message",
      expect.stringContaining("files can only be added while it is a draft"),
    );

    const rows = await db.select().from(datasets).where(eq(datasets.migrationId, migrationId));

    expect(rows).toHaveLength(0);
  });

  describe("balances", () => {
    const VALID_ON = new Date(Date.UTC(2026, 0, 1));

    const bananaFile = (): Uint8Array<ArrayBuffer> =>
      new TextEncoder().encode(
        [
          { table: { name: "FileInfo" } },
          { columnNames: ["IdXml", "ValueXml"] },
          ["OpeningDate", "2026-01-01"],
          { table: { name: "Accounts" } },
          { columnNames: ["Account", "BClass", "Opening"] },
          ["1020", "1", 100],
          ["2800", "2", -100],
        ]
          .map((line) => JSON.stringify(line))
          .join("\n"),
      );

    test("stores the account types to book given by the provider", async () => {
      const [row] = await db
        .insert(migrations)
        .values({ organizationId, userId: TEST_USER_ID, provider: MigrationProvider.BANANA })
        .returning();

      assertNonNullish(row);

      const result = await UploadDatasetsService.create({
        db,
        userId: TEST_USER_ID,
        migrationId: row.id,
      }).upload({
        source: "dataset",
        upload: {
          file: bananaFile(),
          type: MigrationDatasetType.BALANCES,
          validOn: VALID_ON,
          name: "banana.jcsv",
        },
      });

      if (result.status === "error") {
        expect(true).toBeFalse();
        return;
      }

      const [dataset] = await db.select().from(datasets).where(eq(datasets.id, result.result.id));

      expect(dataset?.data).toEqual({
        validOn: { __date__: "2026-01-01" },
        balances: [
          { code: "1020", amount: 100 },
          { code: "2800", amount: -100 },
        ],
        accountTypes: {
          asset: "debit",
          liability: "credit",
          equity: "credit",
          expense: "debit",
          income: "credit",
          closing: null,
        },
      });
    });
  });

  describe("bundle", () => {
    const VALID_ON = new Date(Date.UTC(2026, 0, 1));

    const bananaFile = (): Uint8Array<ArrayBuffer> =>
      new TextEncoder().encode(
        [
          { table: { name: "FileInfo" } },
          { columnNames: ["IdXml", "ValueXml"] },
          ["OpeningDate", "2026-01-01"],
          ["CustomersGroup", "110"],
          { table: { name: "Accounts" } },
          { columnNames: ["Group", "Account", "Description", "BClass", "Gr", "Opening"] },
          ["", "1020", "Bank", "1", "100", 100],
          ["", "110001", "Muster AG", "1", "110", 0],
          ["", "2800", "Capital", "2", "280", -100],
        ]
          .map((line) => JSON.stringify(line))
          .join("\n"),
      );

    const uploadBundle = ({ file }: { file: Uint8Array<ArrayBuffer> }) =>
      UploadDatasetsService.create({ db, userId: TEST_USER_ID, migrationId }).upload({
        source: "bundle",
        upload: {
          file,
          datasets: [
            { type: MigrationDatasetType.ACCOUNTS },
            { type: MigrationDatasetType.CLIENTS },
            { type: MigrationDatasetType.BALANCES, validOn: VALID_ON },
          ],
          name: "banana.jcsv",
        },
      });

    const listDatasets = () =>
      db.select().from(datasets).where(eq(datasets.migrationId, migrationId));

    beforeEach(async () => {
      const [row] = await db
        .insert(migrations)
        .values({ organizationId, userId: TEST_USER_ID, provider: MigrationProvider.BANANA })
        .returning();

      assertNonNullish(row);

      migrationId = row.id;
    });

    test("stores the accounts, the clients and the balances of the file", async () => {
      const result = await uploadBundle({ file: bananaFile() });

      if (result.status === "error") {
        expect(true).toBeFalse();
        return;
      }

      const types = [
        MigrationDatasetType.ACCOUNTS,
        MigrationDatasetType.CLIENTS,
        MigrationDatasetType.BALANCES,
      ];

      expect(result.result.map(({ type }) => type)).toEqual(types);
      expect(result.result.every((dataset) => !("data" in dataset))).toBeTrue();

      const rows = await listDatasets();

      expect(rows.map(({ type }) => type).toSorted()).toEqual(types.toSorted());
      expect(rows.every(({ name }) => name === "banana.jcsv")).toBeTrue();
    });

    test("stores only the given types", async () => {
      const result = await UploadDatasetsService.create({
        db,
        userId: TEST_USER_ID,
        migrationId,
      }).upload({
        source: "bundle",
        upload: {
          file: bananaFile(),
          datasets: [
            { type: MigrationDatasetType.ACCOUNTS },
            { type: MigrationDatasetType.CLIENTS },
          ],
          name: "banana.jcsv",
        },
      });

      expect(result.status).toBe("success");

      const rows = await listDatasets();

      expect(rows.map(({ type }) => type).toSorted()).toEqual(
        [MigrationDatasetType.ACCOUNTS, MigrationDatasetType.CLIENTS].toSorted(),
      );
    });

    test("returns an EngineError and stores nothing when a dataset cannot be read", async () => {
      const consoleError = spyOn(console, "error").mockImplementation(() => {});

      const result = await UploadDatasetsService.create({
        db,
        userId: TEST_USER_ID,
        migrationId,
      }).upload({
        source: "bundle",
        upload: {
          file: bananaFile(),
          datasets: [
            { type: MigrationDatasetType.ACCOUNTS },
            { type: MigrationDatasetType.BALANCES, validOn: new Date(Date.UTC(2026, 7, 17)) },
          ],
          name: "banana.jcsv",
        },
      });

      if (result.status === "success") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.err).toBeInstanceOf(EngineError);
      expect(consoleError).toHaveBeenCalled();
      expect(await listDatasets()).toHaveLength(0);
    });

    test("returns an EngineError when the migration is no longer a draft", async () => {
      await db
        .update(migrations)
        .set({ status: MigrationStatus.SUCCEEDED })
        .where(eq(migrations.id, migrationId));

      const result = await uploadBundle({ file: bananaFile() });

      if (result.status === "success") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.err).toBeInstanceOf(EngineError);
      expect(await listDatasets()).toHaveLength(0);
    });

    const replaceBundle = () =>
      UploadDatasetsService.create({ db, userId: TEST_USER_ID, migrationId }).replace({
        source: "bundle",
        upload: { file: bananaFile(), name: "banana-2.jcsv" },
      });

    test("replaces every dataset of the migration with the new file", async () => {
      const uploaded = await uploadBundle({ file: bananaFile() });

      if (uploaded.status === "error") {
        expect(true).toBeFalse();
        return;
      }

      const result = await replaceBundle();

      if (result.status === "error") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.result.map(({ id }) => id).toSorted()).toEqual(
        uploaded.result.map(({ id }) => id).toSorted(),
      );
      expect(result.result.every(({ version }) => version === 2)).toBeTrue();

      const rows = await listDatasets();

      expect(rows).toHaveLength(3);
      expect(rows.every(({ name }) => name === "banana-2.jcsv")).toBeTrue();
    });

    test("reads the file once for several datasets of the same type", async () => {
      const bexioMigrationId = await createMigration(db, organizationId, TEST_USER_ID);

      await db.insert(datasets).values(
        ["2025.xlsx", "2026.xlsx"].map((name) => ({
          organizationId,
          migrationId: bexioMigrationId,
          type: MigrationDatasetType.JOURNAL,
          name,
          data: [],
        })),
      );

      const provider = createForeignAccountingProvider({ provider: MigrationProvider.BEXIO });

      if (provider.status === "error") {
        throw provider.err;
      }

      const prepareJournal = spyOn(
        Object.getPrototypeOf(provider.result),
        "prepareJournal",
      ).mockResolvedValue({ status: "success", result: [] });

      const result = await UploadDatasetsService.create({
        db,
        userId: TEST_USER_ID,
        migrationId: bexioMigrationId,
      }).replace({
        source: "bundle",
        upload: { file: new Uint8Array(), name: "journal.xlsx" },
      });

      const calls = prepareJournal.mock.calls.length;
      prepareJournal.mockRestore();

      expect(calls).toBe(1);
      expect(result.status).toBe("success");
      if (result.status !== "success") return;

      expect(result.result.map(({ name, version }) => ({ name, version }))).toEqual([
        { name: "journal.xlsx", version: 2 },
        { name: "journal.xlsx", version: 2 },
      ]);
    });

    test("returns an EngineError when the migration has no datasets to replace", async () => {
      const result = await replaceBundle();

      if (result.status === "success") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.err).toBeInstanceOf(EngineError);
      expect(await listDatasets()).toHaveLength(0);
    });
  });

  describe("replace", () => {
    const uploadClients = async () => {
      const result = await upload({
        file: bexioClientsCsv([{ type: "Firma", name: "Muster AG" }]),
        type: MigrationDatasetType.CLIENTS,
      });

      if (result.status === "error") {
        throw result.err;
      }

      return result.result;
    };

    const replace = ({
      datasetId,
      type,
    }: {
      datasetId: string;
      type: MigrationDatasetType.CLIENTS;
    }) =>
      UploadDatasetsService.create({ db, userId: TEST_USER_ID, migrationId }).replace({
        source: "dataset",
        datasetId,
        upload: {
          file: bexioClientsCsv([{ type: "Firma", name: "Beispiel GmbH" }]),
          type,
          name: "clients-2.csv",
        },
      });

    test("replaces the name and the data of a dataset of the draft migration", async () => {
      const dataset = await uploadClients();

      const result = await replace({ datasetId: dataset.id, type: MigrationDatasetType.CLIENTS });

      if (result.status === "error") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.result.id).toBe(dataset.id);
      expect(result.result.name).toBe("clients-2.csv");
      expect(result.result.version).toBe(2);

      const [row] = await db.select().from(datasets).where(eq(datasets.id, dataset.id));

      expect(row?.data).toEqual([expect.objectContaining({ name: "Beispiel GmbH" })]);
    });

    test("returns an EngineError when the file is of another type", async () => {
      const dataset = await uploadClients();

      const result = await UploadDatasetsService.create({
        db,
        userId: TEST_USER_ID,
        migrationId,
      }).replace({
        source: "dataset",
        datasetId: dataset.id,
        upload: {
          file: bexioClientsCsv([{ type: "Firma", name: "Beispiel GmbH" }]),
          type: MigrationDatasetType.ACCOUNTS,
          name: "accounts.xlsx",
        },
      });

      if (result.status === "success") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.err).toBeInstanceOf(EngineError);
    });

    test("returns an EngineError when the migration is no longer a draft", async () => {
      const dataset = await uploadClients();

      await db
        .update(migrations)
        .set({ status: MigrationStatus.FAILED })
        .where(eq(migrations.id, migrationId));

      const result = await replace({ datasetId: dataset.id, type: MigrationDatasetType.CLIENTS });

      if (result.status === "success") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.err).toBeInstanceOf(EngineError);
    });
  });
});
