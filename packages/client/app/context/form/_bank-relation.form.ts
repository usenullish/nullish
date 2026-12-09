import { readTextFormField } from "~/context/form/_contact-details.form";
import { normalizeIban } from "~/context/form/_iban.form";

export const readBankRelationFormFields = ({ formData }: { formData: FormData }) => ({
  name: formData.get("name"),
  iban: normalizeIban(formData.get("iban")),
  invoiceIban: normalizeIban(readTextFormField({ formData, key: "invoiceIban" })),
  currency: formData.get("currency"),
  accountId: formData.get("accountId"),
});
