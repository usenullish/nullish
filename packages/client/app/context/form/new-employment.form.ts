import type { UseActionStateFn } from "~/context/form/form";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import { EmploymentsService } from "~/lib/services/employees+employments.services";
import {
  FormEmploymentFieldsSchema,
  readEmploymentFormFields,
} from "~/context/form/_employment.form";
import type { ApiWithEmployeeIdArgs } from "~/lib/api/_employees";

const FormCreateEmploymentSchema = ApiSchema.Employments.CreateEmploymentRequestSchema.extend(
  FormEmploymentFieldsSchema.shape,
);

export const buildUseNewEmploymentAction = ({
  employeeId,
}: ApiWithEmployeeIdArgs): UseActionStateFn => {
  const useNewEmploymentAction: UseActionStateFn = async (_prevState, formData) => {
    const employment = FormCreateEmploymentSchema.parse(readEmploymentFormFields({ formData }));

    const result = await EmploymentsService.create().submit({ employeeId, employment });

    if (result.status === "error") {
      return { name: "error" as const, err: result.err };
    }

    return { name: "ready" as const, result: undefined };
  };

  return useNewEmploymentAction;
};
