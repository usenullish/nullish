import * as z from "zod";
import { emptyStringToNull } from "@usenullish/nullish-common";
import { readTextFormField } from "~/context/form/_contact-details.form";

export const FormDatesFieldsSchema = z.strictObject({
  startOn: z.coerce.date(),
  endOn: emptyStringToNull(z.coerce.date().nullable()),
});

export const FormPositionFieldsSchema = z.strictObject({
  activityRate: z.coerce.number().nullable(),
});

export const readDatesFormFields = ({ formData }: { formData: FormData }) => ({
  startOn: formData.get("startOn"),
  endOn: readTextFormField({ formData, key: "endOn" }),
});

export const readPositionFormFields = ({ formData }: { formData: FormData }) => ({
  workingTime: formData.get("workingTime"),
  workingScheduleId: formData.get("workingScheduleId"),
  activityRate: readTextFormField({ formData, key: "activityRate" }),
});
