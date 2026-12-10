import { createInsertSchema, createSelectSchema, createUpdateSchema } from "drizzle-orm/zod";
import { WagesSchema } from "../../../db/schemas/payroll/wages";
import { refineCurrencyValue } from "../../../db/_refine";
import {
  INSERT_OMIT_FIELDS,
  ORGANIZATION_ID_OMIT_FIELD,
  UPDATE_OMIT_FIELDS,
  UPDATE_REQUIRED_FIELDS,
} from "../../../primitives";
import { FilterEmploymentsSchema } from "./employments";

const refineWagesAmounts = {
  unitPrice: refineCurrencyValue,
};

export const SelectWagesSchema = createSelectSchema(WagesSchema, refineWagesAmounts);

export const FilterWagesSchema = FilterEmploymentsSchema;

export const InsertWagesSchema = createInsertSchema(WagesSchema, refineWagesAmounts).omit({
  ...ORGANIZATION_ID_OMIT_FIELD,
  ...INSERT_OMIT_FIELDS,
  employmentId: true,
});

export const UpdateWagesSchema = createUpdateSchema(WagesSchema, {
  unitPrice: refineWagesAmounts.unitPrice.optional(),
})
  .omit({
    ...ORGANIZATION_ID_OMIT_FIELD,
    ...UPDATE_OMIT_FIELDS,
    employmentId: true,
  })
  .partial()
  .required(UPDATE_REQUIRED_FIELDS);
