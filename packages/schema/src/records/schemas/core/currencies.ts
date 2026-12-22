import { createSelectSchema } from "drizzle-orm/zod";
import { CurrenciesSchema } from "../../../db/schemas/core/currencies";
import { CurrencyType } from "../../../db";
import * as z from "zod";

// Drizzle does not correctly infer the enum
const refineCurrencyTypeEnums = {
  type: z.enum(CurrencyType),
};

export const SelectCurrenciesSchema = createSelectSchema(CurrenciesSchema, refineCurrencyTypeEnums);
// No insert nor update for currencies supported
