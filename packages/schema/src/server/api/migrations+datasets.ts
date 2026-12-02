import * as z from "zod";
import { PaginationResponseSchema } from "../common/query";
import { DateStringCodec } from "@usenullish/nullish-common";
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

const DatasetTypeSchema = z.enum(MigrationDatasetType);

export const UploadBundleRequestSchema = UploadFileRequestSchema.extend({
  types: z
    .union([DatasetTypeSchema, z.array(DatasetTypeSchema)])
    .transform((types) => (Array.isArray(types) ? types : [types]))
    .pipe(ServicesSchema.MigrationSchema.UploadBundleTypesSchema),
  validOn: DateStringCodec.optional(),
}).refine(
  ServicesSchema.MigrationSchema.hasUploadBundleDate,
  ServicesSchema.MigrationSchema.UPLOAD_BUNDLE_DATE_ERROR,
);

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
