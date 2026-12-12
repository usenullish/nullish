import { emptyStringToNull } from "@usenullish/nullish-common";
import * as z from "zod";

export const FormExemptionWaiverYearsSchema = z.strictObject({
  startYear: z.coerce.number().int(),
  endYear: emptyStringToNull(z.coerce.number().int().nullable()),
});

export const readExemptionWaiverYearsFormFields = ({ formData }: { formData: FormData }) => ({
  startYear: formData.get("startYear"),
  endYear: formData.get("endYear"),
});
