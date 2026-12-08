import type { UseActionStateFn } from "~/context/form/form";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import { type Result, emptyStringToNull } from "@usenullish/nullish-common";
import { OrganizationContributionRatesService } from "~/lib/services/organization-contribution-rates.services";
import {
  FormContributionRateFieldsSchema,
  readContributionRateFormFields,
} from "~/context/form/_organization-contribution-rate.form";

interface SubmitContributionRateArgs {
  formData: FormData;
  organizationId: Api["Organizations"]["Client"]["Organization"]["id"];
}

export const buildUseNewContributionRateAction = ({
  organizationId,
}: Pick<SubmitContributionRateArgs, "organizationId">): UseActionStateFn => {
  const useNewContributionRateAction: UseActionStateFn = async (_prevState, formData) => {
    const result = await submitContributionRate({ formData, organizationId });

    if (result.status === "error") {
      return { name: "error" as const, err: result.err };
    }

    return { name: "ready" as const, result: undefined };
  };

  return useNewContributionRateAction;
};

const { CreateOrganizationContributionRateRequestSchema } = ApiSchema.OrganizationContributionRates;

const FormCreateContributionRateSchema = CreateOrganizationContributionRateRequestSchema.extend({
  ...FormContributionRateFieldsSchema.shape,
  legalSex: emptyStringToNull(
    CreateOrganizationContributionRateRequestSchema.shape.legalSex.unwrap(),
  ),
});

const submitContributionRate = async ({
  formData,
  organizationId,
}: SubmitContributionRateArgs): Promise<
  Result<
    Api["OrganizationContributionRates"]["Client"]["CreateOrganizationContributionRateResponse"]
  >
> => {
  const rate = FormCreateContributionRateSchema.parse(readContributionRateFormFields({ formData }));

  return await OrganizationContributionRatesService.create().submit({ organizationId, rate });
};
