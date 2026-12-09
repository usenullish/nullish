import { createInsertSchema, createSelectSchema, createUpdateSchema } from "drizzle-orm/zod";
import * as z from "zod";
import { EmployeeBankRelationsSchema } from "../../../db/schemas/payroll/bank";
import {
  INSERT_OMIT_FIELDS,
  ORGANIZATION_ID_OMIT_FIELD,
  UPDATE_OMIT_FIELDS,
  UPDATE_REQUIRED_FIELDS,
} from "../../../primitives";
import { IbanSchema } from "../_iban";

const refineEmployeeBankRelations = {
  name: z.string().trim().min(1).max(255),
  iban: IbanSchema,
  accountHolder: z.string().trim().min(1).max(255).nullable(),
};

export const SelectEmployeeBankRelationsSchema = createSelectSchema(
  EmployeeBankRelationsSchema,
  refineEmployeeBankRelations,
).omit({
  ...ORGANIZATION_ID_OMIT_FIELD,
  employeeId: true,
});

export const InsertEmployeeBankRelationsSchema = createInsertSchema(
  EmployeeBankRelationsSchema,
  refineEmployeeBankRelations,
)
  .omit({
    ...ORGANIZATION_ID_OMIT_FIELD,
    ...INSERT_OMIT_FIELDS,
    employeeId: true,
    disabledAt: true,
  })
  .partial({ accountHolder: true });

export const UpdateEmployeeBankRelationsSchema = createUpdateSchema(
  EmployeeBankRelationsSchema,
  refineEmployeeBankRelations,
)
  .omit({
    ...ORGANIZATION_ID_OMIT_FIELD,
    ...UPDATE_OMIT_FIELDS,
    employeeId: true,
  })
  .partial()
  .required(UPDATE_REQUIRED_FIELDS);

export const FilterEmployeeBankRelationsSchema = z.strictObject({
  includeDisabled: z.boolean().optional(),
});
