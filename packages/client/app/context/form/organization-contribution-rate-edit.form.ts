import type { UseActionStateFn } from "~/context/form/form";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import { type Result, emptyStringToNull } from "@usenullish/nullish-common";
import * as z from "zod";
import { OrganizationContributionRatesService } from "~/lib/services/organization-contribution-rates.services";
import {
  FormContributionRateFieldsSchema,
  readContributionRateFormFields,
} from "~/context/form/_organization-contribution-rate.form";

interface SubmitContributionRateEditArgs {
  formData: FormData;
  rateId: Api["OrganizationContributionRates"]["Client"]["OrganizationContributionRate"]["id"];
}

export const buildUseContributionRateEditAction = ({
  rateId,
}: Pick<SubmitContributionRateEditArgs, "rateId">): UseActionStateFn => {
  const useContributionRateEditAction: UseActionStateFn = async (_prevState, formData) => {
    const result = await submitContributionRateEdit({ formData, rateId });

    if (result.status === "error") {
      return { name: "error" as const, err: result.err };
    }

    return { name: "ready" as const, result: undefined };
  };

  return useContributionRateEditAction;
};

const { UpdateOrganizationContributionRateRequestSchema } = ApiSchema.OrganizationContributionRates;

const FormContributionRateEditSchema = UpdateOrganizationContributionRateRequestSchema.extend({
  ...FormContributionRateFieldsSchema.shape,
  version: z.coerce.number(),
  legalSex: emptyStringToNull(
    UpdateOrganizationContributionRateRequestSchema.shape.legalSex.unwrap(),
  ),
});

const submitContributionRateEdit = async ({
  formData,
  rateId,
}: SubmitContributionRateEditArgs): Promise<
  Result<
    Api["OrganizationContributionRates"]["Client"]["UpdateOrganizationContributionRateResponse"]
  >
> => {
  const values = FormContributionRateEditSchema.parse({
    ...readContributionRateFormFields({ formData }),
    version: formData.get("version"),
  });

  return await OrganizationContributionRatesService.create().update({ rateId, values });
};
