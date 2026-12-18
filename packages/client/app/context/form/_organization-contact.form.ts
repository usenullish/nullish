import { readTextFormField } from "~/context/form/_contact-details.form";

export const readOrganizationContactFormFields = ({ formData }: { formData: FormData }) => ({
  type: formData.get("type"),
  lastName: formData.get("lastName"),
  firstName: readTextFormField({ formData, key: "firstName" }),
  companyName: readTextFormField({ formData, key: "companyName" }),
  email: readTextFormField({ formData, key: "email" }),
  phone: readTextFormField({ formData, key: "phone" }),
});
