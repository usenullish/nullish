import * as z from "zod";
import { createTokenSchema } from "@usenullish/nullish-common";
import { readDecimalsFormField } from "~/context/form/_decimals.form";
import { readTextFormField } from "~/context/form/_contact-details.form";

export const FormIndividualContributionAmountFieldsSchema = z.strictObject({
  amount: z.bigint(),
});

export const readIndividualContributionAmountFormFields = ({
  formData,
}: {
  formData: FormData;
}) => {
  const tokenSchema = createTokenSchema({
    decimals: readDecimalsFormField({ formData, key: "decimals" }),
  });

  return {
    amount: tokenSchema.parse(formData.get("amount")),
    periodicity: formData.get("periodicity"),
    currency: formData.get("currency"),
  };
};

export const readIndividualContributionAmountPayerAndCodeFormFields = ({
  formData,
}: {
  formData: FormData;
}) => ({
  contribution: formData.get("contribution"),
  code: readTextFormField({ formData, key: "code" }),
  payer: formData.get("payer"),
});
