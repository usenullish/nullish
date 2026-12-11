import type { Api } from "@usenullish/nullish-schema/server";
import * as z from "zod";

const FormExchangeRatesSchema = z.array(
  z.strictObject({
    currency: z.string().min(1),
    exchangeRate: z.coerce.number().positive(),
  }),
);

export const parseExchangeRates = ({
  formData,
}: {
  formData: FormData;
}): Api["BatchesDrafts"]["Client"]["DraftPayslipsBody"]["exchangeRates"] => {
  const currencies = formData.getAll("currency");

  return FormExchangeRatesSchema.parse(
    formData
      .getAll("exchangeRate")
      .map((exchangeRate, index) => ({ currency: currencies[index], exchangeRate })),
  );
};
