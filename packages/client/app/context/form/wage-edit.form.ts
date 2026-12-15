import type { UseActionStateFn } from "~/context/form/form";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import * as z from "zod";
import { WageRecurrence } from "@usenullish/nullish-schema/db";
import { WagesService } from "~/lib/services/employments+wages.services";
import { FormDatesFieldsSchema } from "~/context/form/_employment.form";
import {
  FormWageFieldsSchema,
  readWageDatesFormFields,
  readWageFormFields,
} from "~/context/form/_wage.form";

const FormWageEditSchema = ApiSchema.Wages.UpdateWageRequestSchema.extend({
  ...FormDatesFieldsSchema.shape,
  ...FormWageFieldsSchema.shape,
  version: z.coerce.number(),
});

const FormChangeWageSchema = ApiSchema.WagesChange.ChangeWageRequestSchema.extend({
  startOn: z.coerce.date(),
  ...FormWageFieldsSchema.shape,
});

export const buildUseWageEditAction = ({
  wage: { id, startOn },
}: {
  wage: Pick<Api["Wages"]["Client"]["Wage"], "id" | "startOn">;
}): UseActionStateFn => {
  const useWageEditAction: UseActionStateFn = async (_prevState, formData) => {
    const { startOn: newStartOn } = FormDatesFieldsSchema.pick({ startOn: true }).parse({
      startOn: formData.get("startOn"),
    });

    const { recurrence } = ApiSchema.Wages.CreateWageRequestSchema.pick({
      recurrence: true,
    }).parse({ recurrence: formData.get("recurrence") });

    const service = WagesService.create();

    // TODO: extract date comparison
    const result =
      recurrence === WageRecurrence.RECURRING && newStartOn.getTime() > startOn.getTime()
        ? await service.change({
            id,
            values: FormChangeWageSchema.parse({
              startOn: formData.get("startOn"),
              ...readWageFormFields({ formData }),
            }),
          })
        : await service.update({
            id,
            values: FormWageEditSchema.parse({
              wageTypeId: formData.get("wageTypeId"),
              recurrence,
              ...readWageDatesFormFields({ formData }),
              ...readWageFormFields({ formData }),
              version: formData.get("version"),
            }),
          });

    if (result.status === "error") {
      return { name: "error" as const, err: result.err };
    }

    return { name: "ready" as const, result: undefined };
  };

  return useWageEditAction;
};
