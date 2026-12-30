import * as z from "zod";
import { PaginationResponseSchema } from "../common/query";
import { DateStringCodec, nonNullish } from "@usenullish/nullish-common";
import { ServicesSchema } from "../../services";
import { withAuditFieldsCodecs } from "./_audit";
import { MIGRATION_DATASET_FILE_MAX_SIZE } from "../constants/migration";
import { MigrationDatasetType } from "../../db/constants/migrations";

export const DatasetSchema = withAuditFieldsCodecs(
  ServicesSchema.MigrationSchema.UploadDatasetResultSchema,
);

const UploadFileRequestSchema = z.strictObject({
  file: z.file().max(MIGRATION_DATASET_FILE_MAX_SIZE).meta({ type: "string", format: "binary" }),
});

export const UploadDatasetRequestSchema = z.discriminatedUnion("type", [
  UploadFileRequestSchema.extend({ type: z.literal(MigrationDatasetType.ACCOUNTS) }),
  UploadFileRequestSchema.extend({
    type: z.literal(MigrationDatasetType.BALANCES),
    validOn: DateStringCodec,
  }),
  UploadFileRequestSchema.extend({ type: z.literal(MigrationDatasetType.JOURNAL) }),
  UploadFileRequestSchema.extend({ type: z.literal(MigrationDatasetType.CLIENTS) }),
  UploadFileRequestSchema.extend({ type: z.literal(MigrationDatasetType.INVOICES) }),
]);

export const UploadDatasetSchema = z.discriminatedUnion("type", [
  z.strictObject({
    type: z.literal(MigrationDatasetType.ACCOUNTS),
  }),
  z.strictObject({
    type: z.literal(MigrationDatasetType.BALANCES),
    validOn: DateStringCodec,
  }),
  z.strictObject({
    type: z.literal(MigrationDatasetType.JOURNAL),
  }),
  z.strictObject({
    type: z.literal(MigrationDatasetType.CLIENTS),
  }),
  z.strictObject({
    type: z.literal(MigrationDatasetType.INVOICES),
  }),
]);

const DatasetTypeSchema = z.enum(MigrationDatasetType);

// A multipart/form can't send a list of objects, so the datasets travel as plain fields: the types, repeated,
// and one date used by the balances. UploadBundleRequestSchema turns them back into datasets.
const UploadBundleMultipartFormSchema = UploadFileRequestSchema.extend({
  types: z.union([
    DatasetTypeSchema,
    z
      .array(DatasetTypeSchema)
      .min(1)
      .refine((types) => new Set(types).size === types.length, {
        message: "Each type can only be sent once",
      }),
  ]),
  validOn: z.iso.date().optional(),
}).refine(
  ({ types, validOn }) =>
    ![types].flat().includes(MigrationDatasetType.BALANCES) || nonNullish(validOn),
  { message: "The balances require a date", path: ["validOn"] },
);

export const UploadBundleSchema = UploadFileRequestSchema.extend({
  datasets: z.array(UploadDatasetSchema).min(1),
});

type UploadDataset = z.input<typeof UploadDatasetSchema>;

export const UploadBundleRequestSchema = z.codec(
  UploadBundleMultipartFormSchema,
  UploadBundleSchema,
  {
    decode: ({ file, types, validOn }) => ({
      file,
      datasets: [types]
        .flat()
        .flatMap<UploadDataset>((type) =>
          type !== MigrationDatasetType.BALANCES
            ? [{ type }]
            : nonNullish(validOn)
              ? [{ type, validOn }]
              : [],
        ),
    }),
    encode: ({ file, datasets }) => ({
      file,
      types: datasets.map(({ type }) => type),
      validOn: datasets.find(
        (dataset): dataset is Extract<UploadDataset, { type: MigrationDatasetType.BALANCES }> =>
          dataset.type === MigrationDatasetType.BALANCES,
      )?.validOn,
    }),
  },
);

export const ReplaceBundleRequestSchema = UploadFileRequestSchema;

export const GetDatasetsResponseSchema = z.strictObject({
  data: z.array(DatasetSchema),
  pagination: PaginationResponseSchema.optional(),
});

export const UploadDatasetResponseSchema = z.strictObject({
  dataset: DatasetSchema,
});

export const UploadBundleResponseSchema = z.strictObject({
  datasets: z.array(DatasetSchema),
});
