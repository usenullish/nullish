import type { UseActionStateFn } from "~/context/form/form";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import * as z from "zod";
import { PositionsService } from "~/lib/services/employments+positions.services";
import { FormPositionFieldsSchema, readPositionFormFields } from "~/context/form/_employment.form";
import type { ApiPositionsGetByIdArgs } from "~/lib/api/_employees";

const FormChangePositionSchema = ApiSchema.PositionsChange.ChangePositionRequestSchema.extend({
  startOn: z.coerce.date(),
  ...FormPositionFieldsSchema.shape,
});

export const buildUseChangePositionAction = ({ id }: ApiPositionsGetByIdArgs): UseActionStateFn => {
  const useChangePositionAction: UseActionStateFn = async (_prevState, formData) => {
    const values = FormChangePositionSchema.parse({
      startOn: formData.get("startOn"),
      ...readPositionFormFields({ formData }),
    });

    const result = await PositionsService.create().change({ id, values });

    if (result.status === "error") {
      return { name: "error" as const, err: result.err };
    }

    return { name: "ready" as const, result: undefined };
  };

  return useChangePositionAction;
};
