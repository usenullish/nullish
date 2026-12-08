import type { UseActionStateFn } from "~/context/form/form";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import type { Result } from "@usenullish/nullish-common";
import { WageTypesService } from "~/lib/services/wage-types.services";
import { FormWageTypeFieldsSchema, readWageTypeFormFields } from "~/context/form/_wage-type.form";

interface SubmitWageTypeArgs {
  formData: FormData;
  organizationId: Api["Organizations"]["Client"]["Organization"]["id"];
}

export const buildUseNewWageTypeAction = ({
  organizationId,
}: Pick<SubmitWageTypeArgs, "organizationId">): UseActionStateFn => {
  const useNewWageTypeAction: UseActionStateFn = async (_prevState, formData) => {
    const result = await submitWageType({ formData, organizationId });

    if (result.status === "error") {
      return { name: "error" as const, err: result.err };
    }

    return { name: "ready" as const, result: undefined };
  };

  return useNewWageTypeAction;
};

const FormCreateWageTypeSchema = ApiSchema.WageTypes.CreateWageTypeRequestSchema.extend(
  FormWageTypeFieldsSchema.shape,
);

const submitWageType = async ({
  formData,
  organizationId,
}: SubmitWageTypeArgs): Promise<Result<Api["WageTypes"]["Client"]["CreateWageTypeResponse"]>> => {
  const wageType = FormCreateWageTypeSchema.parse(readWageTypeFormFields({ formData }));

  return await WageTypesService.create().submit({ organizationId, wageType });
};
