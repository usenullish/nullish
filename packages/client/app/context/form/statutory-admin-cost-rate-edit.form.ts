import type { UseActionStateFn } from "~/context/form/form";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import type { Result } from "@usenullish/nullish-common";
import * as z from "zod";
import { StatutoryAdminCostRatesService } from "~/lib/services/statutory-admin-cost-rates.services";
import {
  FormStatutoryAdminCostRateFieldsSchema,
  readStatutoryAdminCostRateFormFields,
} from "~/context/form/_statutory-admin-cost-rate.form";

interface SubmitStatutoryAdminCostRateEditArgs {
  formData: FormData;
  rateId: Api["StatutoryAdminCostRates"]["Client"]["StatutoryAdminCostRate"]["id"];
}

export const buildUseStatutoryAdminCostRateEditAction = ({
  rateId,
}: Pick<SubmitStatutoryAdminCostRateEditArgs, "rateId">): UseActionStateFn => {
  const useStatutoryAdminCostRateEditAction: UseActionStateFn = async (_prevState, formData) => {
    const result = await submitStatutoryAdminCostRateEdit({ formData, rateId });

    if (result.status === "error") {
      return { name: "error" as const, err: result.err };
    }

    return { name: "ready" as const, result: undefined };
  };

  return useStatutoryAdminCostRateEditAction;
};

const FormStatutoryAdminCostRateEditSchema =
  ApiSchema.StatutoryAdminCostRates.UpdateStatutoryAdminCostRateRequestSchema.extend({
    ...FormStatutoryAdminCostRateFieldsSchema.shape,
    version: z.coerce.number(),
  });

const submitStatutoryAdminCostRateEdit = async ({
  formData,
  rateId,
}: SubmitStatutoryAdminCostRateEditArgs): Promise<
  Result<Api["StatutoryAdminCostRates"]["Client"]["UpdateStatutoryAdminCostRateResponse"]>
> => {
  const values = FormStatutoryAdminCostRateEditSchema.parse({
    ...readStatutoryAdminCostRateFormFields({ formData }),
    version: formData.get("version"),
  });

  return await StatutoryAdminCostRatesService.create().update({ rateId, values });
};
