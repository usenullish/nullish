import type { UseActionStateFn } from "~/context/form/form";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import * as z from "zod";
import { PositionsService } from "~/lib/services/employments+positions.services";
import {
  FormDatesFieldsSchema,
  FormPositionFieldsSchema,
  readDatesFormFields,
  readPositionFormFields,
} from "~/context/form/_employment.form";
import type { ApiPositionsGetByIdArgs } from "~/lib/api/_employees";

const FormPositionEditSchema = ApiSchema.Positions.UpdatePositionRequestSchema.extend({
  ...FormDatesFieldsSchema.shape,
  ...FormPositionFieldsSchema.shape,
  version: z.coerce.number(),
});

export const buildUsePositionEditAction = ({ id }: ApiPositionsGetByIdArgs): UseActionStateFn => {
  const usePositionEditAction: UseActionStateFn = async (_prevState, formData) => {
    const values = FormPositionEditSchema.parse({
      ...readDatesFormFields({ formData }),
      ...readPositionFormFields({ formData }),
      version: formData.get("version"),
    });

    const result = await PositionsService.create().update({ id, values });

    if (result.status === "error") {
      return { name: "error" as const, err: result.err };
    }

    return { name: "ready" as const, result: undefined };
  };

  return usePositionEditAction;
};
