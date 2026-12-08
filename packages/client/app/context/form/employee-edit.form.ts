import * as z from "zod";
import { emptyStringToNull, withoutSpaces } from "@usenullish/nullish-common";
import type { UseActionStateFn } from "~/context/form/form";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import { EmployeesService } from "~/lib/services/employees.services";
import { readEmployeeFormFields } from "~/context/form/new-employee.form";
import type { ApiEmployeesGetByIdArgs } from "~/lib/api/_employees";

const { shape } = ApiSchema.Employees.UpdateEmployeeRequestSchema;

const FormEmployeeEditSchema = ApiSchema.Employees.UpdateEmployeeRequestSchema.extend({
  version: z.coerce.number(),
  bornOn: z.coerce.date(),
  civilStatusOn: emptyStringToNull(z.coerce.date().nullable()),
  phone: withoutSpaces(shape.phone),
});

export const buildUseEmployeeEditAction = ({ id }: ApiEmployeesGetByIdArgs): UseActionStateFn => {
  const useEmployeeEditAction: UseActionStateFn = async (_prevState, formData) => {
    const values = FormEmployeeEditSchema.parse({
      ...readEmployeeFormFields({ formData }),
      version: formData.get("version"),
    });

    const result = await EmployeesService.create().update({ id, values });

    if (result.status === "error") {
      return { name: "error" as const, err: result.err };
    }

    return { name: "ready" as const, result: undefined };
  };

  return useEmployeeEditAction;
};
