import type { UseActionStateFn } from "~/context/form/form";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import type { Result } from "@usenullish/nullish-common";
import * as z from "zod";
import { WageTypesService } from "~/lib/services/wage-types.services";
import { FormWageTypeFieldsSchema, readWageTypeFormFields } from "~/context/form/_wage-type.form";

interface SubmitWageTypeEditArgs {
  formData: FormData;
  wageTypeId: Api["WageTypes"]["Client"]["WageType"]["id"];
}

export const buildUseWageTypeEditAction = ({
  wageTypeId,
}: Pick<SubmitWageTypeEditArgs, "wageTypeId">): UseActionStateFn => {
  const useWageTypeEditAction: UseActionStateFn = async (_prevState, formData) => {
    const result = await submitWageTypeEdit({ formData, wageTypeId });

    if (result.status === "error") {
      return { name: "error" as const, err: result.err };
    }

    return { name: "ready" as const, result: undefined };
  };

  return useWageTypeEditAction;
};

const FormWageTypeEditSchema = ApiSchema.WageTypes.UpdateWageTypeRequestSchema.extend({
  ...FormWageTypeFieldsSchema.shape,
  version: z.coerce.number(),
});

const submitWageTypeEdit = async ({
  formData,
  wageTypeId,
}: SubmitWageTypeEditArgs): Promise<
  Result<Api["WageTypes"]["Client"]["UpdateWageTypeResponse"]>
> => {
  const values = FormWageTypeEditSchema.parse({
    ...readWageTypeFormFields({ formData }),
    version: formData.get("version"),
  });

  return await WageTypesService.create().update({ wageTypeId, values });
};
