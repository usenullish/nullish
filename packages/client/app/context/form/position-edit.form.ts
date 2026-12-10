import type { UseActionStateFn } from "~/context/form/form";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import * as z from "zod";
import { PositionsService } from "~/lib/services/employments+positions.services";
import {
  FormDatesFieldsSchema,
  FormPositionFieldsSchema,
  readDatesFormFields,
  readPositionFormFields,
} from "~/context/form/_employment.form";

const FormPositionEditSchema = ApiSchema.Positions.UpdatePositionRequestSchema.extend({
  ...FormDatesFieldsSchema.shape,
  ...FormPositionFieldsSchema.shape,
  version: z.coerce.number(),
});

const FormChangePositionSchema = ApiSchema.PositionsChange.ChangePositionRequestSchema.extend({
  startOn: z.coerce.date(),
  ...FormPositionFieldsSchema.shape,
});

export const buildUsePositionEditAction = ({
  position: { id, startOn },
}: {
  position: Pick<Api["Positions"]["Client"]["Position"], "id" | "startOn">;
}): UseActionStateFn => {
  const usePositionEditAction: UseActionStateFn = async (_prevState, formData) => {
    const { startOn: newStartOn } = FormDatesFieldsSchema.pick({ startOn: true }).parse({
      startOn: formData.get("startOn"),
    });

    const service = PositionsService.create();

    const result =
      newStartOn.getTime() > startOn.getTime()
        ? await service.change({
            id,
            values: FormChangePositionSchema.parse({
              startOn: formData.get("startOn"),
              ...readPositionFormFields({ formData }),
            }),
          })
        : await service.update({
            id,
            values: FormPositionEditSchema.parse({
              ...readDatesFormFields({ formData }),
              ...readPositionFormFields({ formData }),
              version: formData.get("version"),
            }),
          });

    if (result.status === "error") {
      return { name: "error" as const, err: result.err };
    }

    return { name: "ready" as const, result: undefined };
  };

  return usePositionEditAction;
};
