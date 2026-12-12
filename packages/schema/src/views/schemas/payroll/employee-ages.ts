import { createSelectSchema } from "drizzle-orm/zod";
import { EmployeeAgesView } from "../../../db/views/payroll/employee-ages";
import { SelectEmployeesSchema } from "../../../records/schemas/payroll/employees";

export const SelectEmployeeAgesView = createSelectSchema(EmployeeAgesView).extend({
  employeeId: SelectEmployeesSchema.shape.id,
  contributionsStartOn: SelectEmployeesSchema.shape.bornOn.nullable(),
  retiresOn: SelectEmployeesSchema.shape.bornOn.nullable(),
});
