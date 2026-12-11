import type { UseActionStateFn } from "~/context/form/form";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import type { Result } from "@usenullish/nullish-common";
import { StatutoryAdminCostRatesService } from "~/lib/services/statutory-admin-cost-rates.services";
import {
  FormStatutoryAdminCostRateFieldsSchema,
  readStatutoryAdminCostRateFormFields,
} from "~/context/form/_statutory-admin-cost-rate.form";

interface SubmitStatutoryAdminCostRateArgs {
  formData: FormData;
  organizationId: Api["Organizations"]["Client"]["Organization"]["id"];
}

export const buildUseNewStatutoryAdminCostRateAction = ({
  organizationId,
}: Pick<SubmitStatutoryAdminCostRateArgs, "organizationId">): UseActionStateFn => {
  const useNewStatutoryAdminCostRateAction: UseActionStateFn = async (_prevState, formData) => {
    const result = await submitStatutoryAdminCostRate({ formData, organizationId });

    if (result.status === "error") {
      return { name: "error" as const, err: result.err };
    }

    return { name: "ready" as const, result: undefined };
  };

  return useNewStatutoryAdminCostRateAction;
};

const FormCreateStatutoryAdminCostRateSchema =
  ApiSchema.StatutoryAdminCostRates.CreateStatutoryAdminCostRateRequestSchema.extend(
    FormStatutoryAdminCostRateFieldsSchema.shape,
  );

const submitStatutoryAdminCostRate = async ({
  formData,
  organizationId,
}: SubmitStatutoryAdminCostRateArgs): Promise<
  Result<Api["StatutoryAdminCostRates"]["Client"]["CreateStatutoryAdminCostRateResponse"]>
> => {
  const rate = FormCreateStatutoryAdminCostRateSchema.parse(
    readStatutoryAdminCostRateFormFields({ formData }),
  );

  return await StatutoryAdminCostRatesService.create().submit({ organizationId, rate });
};
