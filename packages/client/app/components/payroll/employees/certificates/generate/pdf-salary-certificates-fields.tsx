import { useId } from "react";
import { nonNullish } from "@usenullish/nullish-common";
import { ContactType } from "@usenullish/nullish-schema/db";
import type { Api } from "@usenullish/nullish-schema/server";
import { Field, FieldLabel } from "~/ui/components/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/ui/components/select";
import { useOrganization } from "~/context/contexts/organization.context";
import { useDefaultTemplateLanguages } from "~/kit/format/language.hooks";
import { useI18n } from "~/kit/i18n/i18n.context";

export const PdfSalaryCertificatesFields = ({
  contacts,
}: {
  contacts: Api["OrganizationContacts"]["Client"]["OrganizationContact"][];
}) => {
  const { i18n } = useI18n();
  const organization = useOrganization();
  const languages = useDefaultTemplateLanguages();
  const contactId = useId();
  const languageId = useId();

  const contactItems = contacts.map(({ id, firstName, lastName }) => ({
    value: id,
    label: [firstName, lastName].filter(nonNullish).join(" "),
  }));

  const defaultContact = contacts.find(({ type }) => type === ContactType.PAYROLL) ?? contacts[0];

  const defaultLanguage = languages.find(
    ({ value }) => value === (organization.language ?? i18n.lang),
  );

  return (
    <>
      <Field>
        <FieldLabel htmlFor={contactId}>{i18n.salary_certificates.label.contact}</FieldLabel>
        <Select
          items={contactItems}
          name="contactId"
          defaultValue={defaultContact?.id ?? null}
          required
        >
          <SelectTrigger id={contactId} className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {contactItems.map(({ value, label }) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>

      <Field>
        <FieldLabel htmlFor={languageId}>{i18n.core.label.language}</FieldLabel>
        <Select
          items={languages}
          name="language"
          defaultValue={defaultLanguage?.value ?? null}
          required
        >
          <SelectTrigger id={languageId} className="w-full">
            <SelectValue placeholder={i18n.core.label.select_language} />
          </SelectTrigger>
          <SelectContent>
            {languages.map(({ value, label }) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
    </>
  );
};
