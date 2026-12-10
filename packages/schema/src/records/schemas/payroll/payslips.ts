import { createInsertSchema, createSelectSchema } from "drizzle-orm/zod";
import * as z from "zod";
import { PayslipLinesSchema, PayslipsSchema } from "../../../db/schemas/payroll/payslips";
import { PayslipStatus } from "../../../db";
import { refineCurrencyValue, refineExchangeRate } from "../../../db/_refine";
import { INSERT_OMIT_FIELDS, ORGANIZATION_ID_OMIT_FIELD } from "../../../primitives";

// Drizzle does not correctly infer the enum
const refinePayslips = {
  status: z.enum(PayslipStatus),
  exchangeRate: refineExchangeRate,
};

export const SelectPayslipsSchema = createSelectSchema(PayslipsSchema, refinePayslips);

export const InsertPayslipsSchema = createInsertSchema(PayslipsSchema, {
  ...refinePayslips,
  exchangeRate: refineExchangeRate.optional(),
}).omit({
  ...ORGANIZATION_ID_OMIT_FIELD,
  ...INSERT_OMIT_FIELDS,
  status: true,
});

const refinePayslipLinesAmounts = {
  unitPrice: refineCurrencyValue,
  amount: refineCurrencyValue,
};

export const SelectPayslipLinesSchema = createSelectSchema(
  PayslipLinesSchema,
  refinePayslipLinesAmounts,
);

export const InsertPayslipLinesSchema = createInsertSchema(
  PayslipLinesSchema,
  refinePayslipLinesAmounts,
).omit({
  ...ORGANIZATION_ID_OMIT_FIELD,
  ...INSERT_OMIT_FIELDS,
  payslipId: true,
  amount: true,
});
