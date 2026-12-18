import { createSelectSchema } from "drizzle-orm/zod";
import { BatchExchangeRatesSchema } from "../../../db/schemas/payroll/batch-exchange-rates";
import { refineExchangeRate } from "../../../db/_refine";

export const SelectBatchExchangeRatesSchema = createSelectSchema(BatchExchangeRatesSchema, {
  exchangeRate: refineExchangeRate,
});
