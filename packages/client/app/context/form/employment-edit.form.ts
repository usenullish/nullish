import type { UseActionStateFn } from "~/context/form/form";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import * as z from "zod";
import { EmploymentsService } from "~/lib/services/employees+employments.services";
import {
  FormEmploymentFieldsSchema,
  readEmploymentFormFields,
} from "~/context/form/_employment.form";
import type { ApiEmploymentsGetByIdArgs } from "~/lib/api/_employees";

const FormEmploymentEditSchema = ApiSchema.Employments.UpdateEmploymentRequestSchema.extend({
  ...FormEmploymentFieldsSchema.shape,
  version: z.coerce.number(),
});

export const buildUseEmploymentEditAction = ({
  id,
}: ApiEmploymentsGetByIdArgs): UseActionStateFn => {
  const useEmploymentEditAction: UseActionStateFn = async (_prevState, formData) => {
    const values = FormEmploymentEditSchema.parse({
      ...readEmploymentFormFields({ formData }),
      version: formData.get("version"),
    });

    const result = await EmploymentsService.create().update({ id, values });

    if (result.status === "error") {
      return { name: "error" as const, err: result.err };
    }

    return { name: "ready" as const, result: undefined };
  };

  return useEmploymentEditAction;
};
