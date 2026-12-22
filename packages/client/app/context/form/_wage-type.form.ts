import { emptyStringToNull } from "@usenullish/nullish-common";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import * as z from "zod";

const { CreateWageTypeRequestSchema } = ApiSchema.WageTypes;

export const FormWageTypeFieldsSchema = z.strictObject({
  name: emptyStringToNull(z.string().nullable()),
  salaryCertificateBox: emptyStringToNull(
    CreateWageTypeRequestSchema.shape.salaryCertificateBox.unwrap(),
  ),
});

export const readWageTypeFormFields = ({ formData }: { formData: FormData }) => ({
  code: formData.get("code"),
  name: formData.get("name"),
  kind: formData.get("kind"),
  accountId: formData.get("accountId"),
  inGrossSalary: formData.get("inGrossSalary") === "true",
  salaryCertificateBox: formData.get("salaryCertificateBox"),
  contributions: formData.getAll("contributions"),
  recurrences: formData.getAll("recurrences"),
});
