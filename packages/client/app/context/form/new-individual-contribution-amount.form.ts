import type { UseActionStateFn } from "~/context/form/form";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import { IndividualContributionAmountsService } from "~/lib/services/employments+individual-contribution-amounts.services";
import { FormDatesFieldsSchema, readDatesFormFields } from "~/context/form/_employment.form";
import {
  FormIndividualContributionAmountFieldsSchema,
  readIndividualContributionAmountPayerAndCodeFormFields,
  readIndividualContributionAmountFormFields,
} from "~/context/form/_individual-contribution-amount.form";
import type { ApiWithEmploymentIdArgs } from "~/lib/api/_employees";

const FormCreateIndividualContributionAmountSchema =
  ApiSchema.IndividualContributionAmounts.CreateIndividualContributionAmountRequestSchema.extend({
    ...FormDatesFieldsSchema.shape,
    ...FormIndividualContributionAmountFieldsSchema.shape,
  });

export const buildUseNewIndividualContributionAmountAction = ({
  employmentId,
}: ApiWithEmploymentIdArgs): UseActionStateFn => {
  const useNewIndividualContributionAmountAction: UseActionStateFn = async (
    _prevState,
    formData,
  ) => {
    const values = FormCreateIndividualContributionAmountSchema.parse({
      ...readIndividualContributionAmountPayerAndCodeFormFields({ formData }),
      ...readDatesFormFields({ formData }),
      ...readIndividualContributionAmountFormFields({ formData }),
    });

    const result = await IndividualContributionAmountsService.create().create({
      employmentId,
      values,
    });

    if (result.status === "error") {
      return { name: "error" as const, err: result.err };
    }

    return { name: "ready" as const, result: undefined };
  };

  return useNewIndividualContributionAmountAction;
};
