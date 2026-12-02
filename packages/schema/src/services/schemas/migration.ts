import * as z from "zod";
import { MigrationDatasetType } from "../../db/constants/migrations";
import {
  InsertDatasetsSchema,
  SelectDatasetsSchema,
} from "../../records/schemas/migration/datasets";
import { ForeignOpeningBalancesSchema } from "../../migration/schemas/foreign";

const UploadFileArgsSchema = z.strictObject({
  file: z.instanceof(Uint8Array),
  name: InsertDatasetsSchema.shape.name,
});

export const UploadDatasetArgsSchema = z.discriminatedUnion("type", [
  UploadFileArgsSchema.extend({ type: z.literal(MigrationDatasetType.ACCOUNTS) }),
  UploadFileArgsSchema.extend({
    type: z.literal(MigrationDatasetType.BALANCES),
    validOn: ForeignOpeningBalancesSchema.shape.validOn,
  }),
  UploadFileArgsSchema.extend({ type: z.literal(MigrationDatasetType.JOURNAL) }),
  UploadFileArgsSchema.extend({ type: z.literal(MigrationDatasetType.CLIENTS) }),
  UploadFileArgsSchema.extend({ type: z.literal(MigrationDatasetType.INVOICES) }),
]);

export const UploadBundleTypesSchema = z
  .array(z.enum(MigrationDatasetType))
  .nonempty()
  .refine((types) => new Set(types).size === types.length, { message: "Duplicate types" });

export const hasUploadBundleDate = ({
  types,
  validOn,
}: {
  types: MigrationDatasetType[];
  validOn?: Date;
}): boolean => !types.includes(MigrationDatasetType.BALANCES) || validOn !== undefined;

export const UPLOAD_BUNDLE_DATE_ERROR = {
  message: "The balances require a date",
  path: ["validOn"],
};

export const UploadBundleArgsSchema = UploadFileArgsSchema.extend({
  types: UploadBundleTypesSchema,
  validOn: ForeignOpeningBalancesSchema.shape.validOn.optional(),
}).refine(hasUploadBundleDate, UPLOAD_BUNDLE_DATE_ERROR);

export const UploadArgsSchema = z.discriminatedUnion("source", [
  z.strictObject({
    source: z.literal("dataset"),
    upload: UploadDatasetArgsSchema,
  }),
  z.strictObject({
    source: z.literal("bundle"),
    upload: UploadBundleArgsSchema,
  }),
]);

export const UploadDatasetResultSchema = SelectDatasetsSchema.omit({ data: true });
