import { createInsertSchema, createSelectSchema } from "drizzle-orm/zod";
import * as z from "zod";
import { BatchesSchema } from "../../../db/schemas/payroll/batches";
import { BatchStatus } from "../../../db";
import { INSERT_OMIT_FIELDS, ORGANIZATION_ID_OMIT_FIELD } from "../../../primitives";

// Drizzle does not correctly infer the enum
const refineBatchesEnums = {
  status: z.enum(BatchStatus),
};

export const SelectBatchesSchema = createSelectSchema(BatchesSchema, refineBatchesEnums);

export const InsertBatchesSchema = createInsertSchema(BatchesSchema, refineBatchesEnums).omit({
  ...ORGANIZATION_ID_OMIT_FIELD,
  ...INSERT_OMIT_FIELDS,
  status: true,
});
