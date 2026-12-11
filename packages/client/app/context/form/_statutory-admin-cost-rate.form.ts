import { emptyStringToNull } from "@usenullish/nullish-common";
import * as z from "zod";

export const FormStatutoryAdminCostRateFieldsSchema = z.strictObject({
  rate: z.coerce.number(),
  startOn: z.coerce.date(),
  endOn: emptyStringToNull(z.coerce.date().nullable()),
});

export const readStatutoryAdminCostRateFormFields = ({ formData }: { formData: FormData }) => ({
  contribution: formData.get("contribution"),
  payer: formData.get("payer"),
  rate: formData.get("rate"),
  startOn: formData.get("startOn"),
  endOn: formData.get("endOn"),
});
