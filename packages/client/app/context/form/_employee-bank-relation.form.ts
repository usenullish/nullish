import { readTextFormField } from "~/context/form/_contact-details.form";
import { normalizeIban } from "~/context/form/_iban.form";

export const readEmployeeBankRelationFormFields = ({ formData }: { formData: FormData }) => ({
  name: formData.get("name"),
  iban: normalizeIban(formData.get("iban")),
  accountHolder: readTextFormField({ formData, key: "accountHolder" }),
});
