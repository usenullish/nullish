import type { UseActionStateFn } from "~/context/form/form";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import * as z from "zod";
import { IndividualContributionAmountsService } from "~/lib/services/employments+individual-contribution-amounts.services";
import { FormDatesFieldsSchema, readDatesFormFields } from "~/context/form/_employment.form";
import {
  FormIndividualContributionAmountFieldsSchema,
  readIndividualContributionAmountPayerAndCodeFormFields,
  readIndividualContributionAmountFormFields,
} from "~/context/form/_individual-contribution-amount.form";

const FormIndividualContributionAmountEditSchema =
  ApiSchema.IndividualContributionAmounts.UpdateIndividualContributionAmountRequestSchema.extend({
    ...FormDatesFieldsSchema.shape,
    ...FormIndividualContributionAmountFieldsSchema.shape,
    version: z.coerce.number(),
  });

const FormChangeIndividualContributionAmountSchema =
  ApiSchema.IndividualContributionAmountsChange.ChangeIndividualContributionAmountRequestSchema.extend(
    {
      startOn: z.coerce.date(),
      ...FormIndividualContributionAmountFieldsSchema.shape,
    },
  );

export const buildUseIndividualContributionAmountEditAction = ({
  amount: { id, startOn },
}: {
  amount: Pick<
    Api["IndividualContributionAmounts"]["Client"]["IndividualContributionAmount"],
    "id" | "startOn"
  >;
}): UseActionStateFn => {
  const useIndividualContributionAmountEditAction: UseActionStateFn = async (
    _prevState,
    formData,
  ) => {
    const { startOn: newStartOn } = FormDatesFieldsSchema.pick({ startOn: true }).parse({
      startOn: formData.get("startOn"),
    });

    const service = IndividualContributionAmountsService.create();

    const result =
      newStartOn.getTime() > startOn.getTime()
        ? await service.change({
            id,
            values: FormChangeIndividualContributionAmountSchema.parse({
              startOn: formData.get("startOn"),
              ...readIndividualContributionAmountFormFields({ formData }),
            }),
          })
        : await service.update({
            id,
            values: FormIndividualContributionAmountEditSchema.parse({
              ...readIndividualContributionAmountPayerAndCodeFormFields({ formData }),
              ...readDatesFormFields({ formData }),
              ...readIndividualContributionAmountFormFields({ formData }),
              version: formData.get("version"),
            }),
          });

    if (result.status === "error") {
      return { name: "error" as const, err: result.err };
    }

    return { name: "ready" as const, result: undefined };
  };

  return useIndividualContributionAmountEditAction;
};
