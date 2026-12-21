import { createInsertSchema, createSelectSchema } from "drizzle-orm/zod";
import { BatchExchangeRatesSchema } from "../../../db/schemas/payroll/batch-exchange-rates";
import { refineExchangeRate } from "../../../db/_refine";
import { INSERT_OMIT_FIELDS, ORGANIZATION_ID_OMIT_FIELD } from "../../../primitives";

export const SelectBatchExchangeRatesSchema = createSelectSchema(BatchExchangeRatesSchema, {
  exchangeRate: refineExchangeRate,
});

export const InsertBatchExchangeRatesSchema = createInsertSchema(BatchExchangeRatesSchema, {
  exchangeRate: refineExchangeRate,
}).omit({
  ...ORGANIZATION_ID_OMIT_FIELD,
  ...INSERT_OMIT_FIELDS,
});
