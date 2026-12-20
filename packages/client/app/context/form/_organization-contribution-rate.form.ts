import { createTokenSchema, emptyStringToNull } from "@usenullish/nullish-common";
import * as z from "zod";
import { readDecimalsFormField } from "~/context/form/_decimals.form";

export const FormContributionRateFieldsSchema = z.strictObject({
  code: emptyStringToNull(z.string().nullable()),
  rate: z.coerce.number(),
  annualMinSalary: z.bigint().nullable(),
  annualMaxSalary: z.bigint().nullable(),
  startOn: z.coerce.date(),
  endOn: emptyStringToNull(z.coerce.date().nullable()),
});

export const readContributionRateFormFields = ({ formData }: { formData: FormData }) => {
  const tokenSchema = createTokenSchema({
    decimals: readDecimalsFormField({ formData, key: "decimals" }),
  });

  const readAmount = (key: string) =>
    emptyStringToNull(tokenSchema.nullable()).parse(formData.get(key));

  return {
    contribution: formData.get("contribution"),
    code: formData.get("code"),
    legalSex: formData.get("legalSex"),
    payer: formData.get("payer"),
    rate: formData.get("rate"),
    annualMinSalary: readAmount("annualMinSalary"),
    annualMaxSalary: readAmount("annualMaxSalary"),
    startOn: formData.get("startOn"),
    endOn: formData.get("endOn"),
  };
};
