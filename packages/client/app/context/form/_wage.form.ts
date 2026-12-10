import * as z from "zod";
import { createTokenSchema } from "@usenullish/nullish-common";
import { readDecimalsFormField } from "~/context/form/_decimals.form";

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
