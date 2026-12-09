import * as z from "zod";
import { emptyStringToNull } from "@usenullish/nullish-common";
import { readTextFormField } from "~/context/form/_contact-details.form";

export const FormEmploymentFieldsSchema = z.strictObject({
  startOn: z.coerce.date(),
  endOn: emptyStringToNull(z.coerce.date().nullable()),
  activityRate: z.coerce.number().nullable(),
});

export const readEmploymentFormFields = ({ formData }: { formData: FormData }) => ({
  startOn: formData.get("startOn"),
  endOn: readTextFormField({ formData, key: "endOn" }),
  workingTime: formData.get("workingTime"),
  workingScheduleId: formData.get("workingScheduleId"),
  activityRate: readTextFormField({ formData, key: "activityRate" }),
});
