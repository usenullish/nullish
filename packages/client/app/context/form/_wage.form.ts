import * as z from "zod";
import { createTokenSchema } from "@usenullish/nullish-common";
import { WageRecurrence } from "@usenullish/nullish-schema/db";
import { readDecimalsFormField } from "~/context/form/_decimals.form";
import { readDatesFormFields } from "~/context/form/_employment.form";

export const FormWageFieldsSchema = z.strictObject({
  quantity: z.coerce.number(),
  unitPrice: z.bigint(),
});

export const readWageFormFields = ({ formData }: { formData: FormData }) => {
  const tokenSchema = createTokenSchema({
    decimals: readDecimalsFormField({ formData, key: "decimals" }),
  });

  return {
    quantity: formData.get("quantity"),
    unitPrice: tokenSchema.parse(formData.get("unitPrice")),
    currency: formData.get("currency"),
  };
};

export const readWageDatesFormFields = ({ formData }: { formData: FormData }) => {
  const dates = readDatesFormFields({ formData });

  return formData.get("recurrence") === WageRecurrence.ONE_TIME
    ? { ...dates, endOn: dates.startOn }
    : dates;
};
