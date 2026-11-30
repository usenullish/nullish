import { emptyStringToNull } from "@usenullish/nullish-common";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import * as z from "zod";

const {
  shape: { accountId, vatRateId, bankRelationId },
} = ApiSchema.Profiles.CreateProfileRequestSchema;

export const ProfileFormFieldsSchema = z.strictObject({
  accountId: emptyStringToNull(accountId),
  paymentTermDays: emptyStringToNull(z.coerce.number().nullable()),
  vatRateId: emptyStringToNull(vatRateId),
  bankRelationId: emptyStringToNull(bankRelationId),
});

export const readProfileFormFields = ({ formData }: { formData: FormData }) => ({
  name: formData.get("name"),
  accountId: formData.get("accountId"),
  paymentTermDays: formData.get("paymentTermDays"),
  vatRateId: formData.get("vatRateId"),
  bankRelationId: formData.get("bankRelationId"),
});
