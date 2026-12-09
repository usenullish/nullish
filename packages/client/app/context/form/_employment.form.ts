import * as z from "zod";
import { emptyStringToNull } from "@usenullish/nullish-common";
import { readTextFormField } from "~/context/form/_contact-details.form";

export const FormEmploymentFieldsSchema = z.strictObject({
  startOn: z.coerce.date(),
  endOn: emptyStringToNull(z.coerce.date().nullable()),
  weeklyHours: z.coerce.number().nullable(),
  activityRate: z.coerce.number().nullable(),
});

export const readEmploymentFormFields = ({ formData }: { formData: FormData }) => ({
  startOn: formData.get("startOn"),
  endOn: readTextFormField({ formData, key: "endOn" }),
  workingTime: formData.get("workingTime"),
  weeklyHours: readTextFormField({ formData, key: "weeklyHours" }),
  activityRate: readTextFormField({ formData, key: "activityRate" }),
});
