import type { DbUserContextArgs } from "@usenullish/nullish-db";
import { encodeWithCodecs, type Result, tryCatch } from "@usenullish/nullish-common";
import { createForeignAccountingProvider } from "@usenullish/nullish-migration";
import { MigrationDatasetType, MigrationStatus } from "@usenullish/nullish-schema/db";
import { MigrationSchema } from "@usenullish/nullish-schema/migration";
import type { Records } from "@usenullish/nullish-schema/records";
import { type Services, ServicesSchema } from "@usenullish/nullish-schema/services";
import { EngineError } from "../../errors";
import { ServiceContext } from "../../_service/service";
import { getMigration } from "../_helpers/migrations";
import { getDataset, insertDataset, updateDataset } from "../_helpers/datasets";

type Migration = Records["Migration"]["Migrations"]["Select"];
type Dataset = Records["Migration"]["Datasets"]["Select"];
type InsertDatasets = Records["Migration"]["Datasets"]["Insert"];
type UploadArgs = Services["Migration"]["Upload"]["Args"];
type UploadDatasetArgs = Services["Migration"]["UploadDataset"]["Args"];
type UploadBundleArgs = Extract<UploadArgs, { source: "bundle" }>["upload"];
type UploadDatasetResult = Services["Migration"]["UploadDataset"]["Result"];

export type UploadDatasetsServiceArgs = DbUserContextArgs & {
  migrationId: Migration["id"];
};

class MigrationNotDraftError extends EngineError {}
class MigrationFileUnreadableError extends EngineError {}
class MigrationDatasetTypeMismatchError extends EngineError {}

export class UploadDatasetsService extends ServiceContext {
  readonly #migrationId: Migration["id"];

  private constructor({ migrationId, ...rest }: UploadDatasetsServiceArgs) {
    super(rest);

    this.#migrationId = migrationId;
  }

  static create(args: UploadDatasetsServiceArgs): UploadDatasetsService {
    return new this(args);
  }

  upload(args: Extract<UploadArgs, { source: "dataset" }>): Promise<Result<UploadDatasetResult>>;
  upload(args: Extract<UploadArgs, { source: "bundle" }>): Promise<Result<UploadDatasetResult[]>>;

  upload(args: UploadArgs): Promise<Result<UploadDatasetResult | UploadDatasetResult[]>> {
    return tryCatch(async () => {
      return await this._withAuth(async (tx) => {
        const migration = await getMigration({ tx, id: this.#migrationId });

        this.#assertDraft({ migration });

        const insert = async ({
          type,
          name,
          data,
        }: Pick<InsertDatasets, "type" | "name" | "data">): Promise<UploadDatasetResult> => {
          const { data: _data, ...inserted } = await insertDataset({
            tx,
            migration,
            values: { type, name, data },
          });

          return inserted;
        };

        if (args.source === "dataset") {
          const { type, name } = args.upload;

          const dataset = await this.#parseDataset({
            migration,
            args: args.upload,
          });

          return await insert({
            type,
            name,
            data: dataset,
          });
        }

        const datasets = await this.#parseBundle({ migration, upload: args.upload });
        return await Promise.all(datasets.map(insert));
      });
    });
  }

  async #parseBundle({
    migration,
    upload: { file, name, types, validOn },
  }: {
    migration: Migration;
    upload: UploadBundleArgs;
  }): Promise<Pick<InsertDatasets, "type" | "name" | "data">[]> {
    const bundle = types.map((type) =>
      ServicesSchema.MigrationSchema.UploadDatasetArgsSchema.parse({ file, name, type, validOn }),
    );

    return await Promise.all(
      bundle.map(async (dataset) => ({
        type: dataset.type,
        name,
        data: await this.#parseDataset({ migration, args: dataset }),
      })),
    );
  }

  replace({
    datasetId,
    ...args
  }: { datasetId: Dataset["id"] } & UploadDatasetArgs): Promise<Result<UploadDatasetResult>> {
    return tryCatch(async () => {
      return await this._withAuth(async (tx) => {
        const migration = await getMigration({ tx, id: this.#migrationId });

        this.#assertDraft({ migration });

        const dataset = await getDataset({ tx, migrationId: migration.id, id: datasetId });

        this.#assertSameType({ dataset, args });

        const data = await this.#parseDataset({ migration, args });

        const { data: _data, ...replaced } = await updateDataset({
          tx,
          id: dataset.id,
          values: { name: args.name, data },
        });

        return replaced;
      });
    });
  }

  async #parseDataset({
    migration: { provider },
    args,
  }: {
    migration: Migration;
    args: UploadDatasetArgs;
  }): Promise<InsertDatasets["data"]> {
    const providerResult = createForeignAccountingProvider({ provider });

    if (providerResult.status === "error") {
      throw providerResult.err;
    }

    const { result: foreignAccounting } = providerResult;

    const prepareBalances = async ({
      file,
      validOn,
    }: Pick<
      Extract<UploadDatasetArgs, { type: MigrationDatasetType.BALANCES }>,
      "file" | "validOn"
    >): Promise<Result<InsertDatasets["data"]>> => {
      const balances = await foreignAccounting.prepareBalances({
        bytes: file,
        validOn,
      });

      if (balances.status === "error") {
        return balances;
      }

      return {
        status: "success",
        result: encodeWithCodecs({
          schema: MigrationSchema.Foreign.ForeignOpeningBalancesSchema,
          value: {
            validOn,
            balances: balances.result,
            ...foreignAccounting.getBalancesFilter(),
          },
        }),
      };
    };

    const prepare = async (): Promise<Result<InsertDatasets["data"]>> => {
      switch (args.type) {
        case MigrationDatasetType.ACCOUNTS:
          return foreignAccounting.prepareAccounts({ bytes: args.file });
        case MigrationDatasetType.BALANCES:
          return prepareBalances({ file: args.file, validOn: args.validOn });
        case MigrationDatasetType.JOURNAL:
          return foreignAccounting.prepareJournal({ bytes: args.file });
        case MigrationDatasetType.CLIENTS:
          return foreignAccounting.prepareClients({ bytes: args.file });
        case MigrationDatasetType.INVOICES:
          return foreignAccounting.prepareInvoices({ bytes: args.file });
      }
    };

    const parsed = await prepare();

    if (parsed.status === "error") {
      console.error(parsed.err);
      throw new MigrationFileUnreadableError(
        `The file ${args.name} could not be read as ${args.type}`,
      );
    }

    return parsed.result;
  }

  #assertSameType({ dataset: { id, type }, args }: { dataset: Dataset; args: UploadDatasetArgs }) {
    if (type !== args.type) {
      throw new MigrationDatasetTypeMismatchError(
        `Dataset ${id} holds ${type}, it cannot be replaced by ${args.type}`,
      );
    }
  }

  #assertDraft({ migration: { id, status } }: { migration: Migration }) {
    if (status !== MigrationStatus.DRAFT) {
      throw new MigrationNotDraftError(
        `Migration ${id} is ${status}, files can only be added while it is a draft`,
      );
    }
  }
}
