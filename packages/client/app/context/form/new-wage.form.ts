import type { UseActionStateFn } from "~/context/form/form";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import { WagesService } from "~/lib/services/employments+wages.services";
import { FormDatesFieldsSchema } from "~/context/form/_employment.form";
import {
  FormWageFieldsSchema,
  readWageDatesFormFields,
  readWageFormFields,
} from "~/context/form/_wage.form";
import type { ApiWithEmploymentIdArgs } from "~/lib/api/_employees";

const FormCreateWageSchema = ApiSchema.Wages.CreateWageRequestSchema.extend({
  ...FormDatesFieldsSchema.shape,
  ...FormWageFieldsSchema.shape,
});

export const buildUseNewWageAction = ({
  employmentId,
}: ApiWithEmploymentIdArgs): UseActionStateFn => {
  const useNewWageAction: UseActionStateFn = async (_prevState, formData) => {
    const values = FormCreateWageSchema.parse({
      wageTypeId: formData.get("wageTypeId"),
      recurrence: formData.get("recurrence"),
      ...readWageDatesFormFields({ formData }),
      ...readWageFormFields({ formData }),
    });

    const result = await WagesService.create().create({ employmentId, values });

    if (result.status === "error") {
      return { name: "error" as const, err: result.err };
    }

    return { name: "ready" as const, result: undefined };
  };

  return useNewWageAction;
};
