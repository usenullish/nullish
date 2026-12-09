import { emptyStringToNull } from "@usenullish/nullish-common";
import * as z from "zod";

export const FormWorkingScheduleFieldsSchema = z.strictObject({
  description: emptyStringToNull(z.string().nullable()),
  weeklyHours: z.coerce.number(),
});

export const readWorkingScheduleFormFields = ({ formData }: { formData: FormData }) => ({
  description: formData.get("description"),
  weeklyHours: formData.get("weeklyHours"),
});
