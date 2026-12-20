import { useId } from "react";
import type { Nullable } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { ContactType } from "@usenullish/nullish-schema/db";
import { Field, FieldLabel } from "~/ui/components/field";
import { Input } from "~/ui/components/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/ui/components/select";
import { EMAIL_PLACEHOLDER, PHONE_PLACEHOLDER } from "~/components/core/communication-fields";
import { useI18n } from "~/kit/i18n/i18n.context";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

export const OrganizationContactFields = ({
  contact,
  preselected,
}: {
  contact?: Api["OrganizationContacts"]["Client"]["OrganizationContact"];
  preselected?: Nullable<string>;
}) => {
  const { i18n } = useI18n();
  const typeId = useId();
  const lastNameId = useId();
  const firstNameId = useId();
  const companyNameId = useId();
  const emailId = useId();
  const phoneId = useId();

  const types = Object.values(ContactType).map((value) => ({
    value,
    label: i18n.contacts.type[value],
  }));

  const preselectedType = types.find(({ value }) => value === preselected)?.value;

  return (
    <>
      <Field>
        <FieldLabel htmlFor={typeId}>{i18n.contacts.label.area}</FieldLabel>
        <Select
          items={types}
          name="type"
          defaultValue={contact?.type ?? preselectedType ?? ContactType.GENERAL}
          required
        >
          <SelectTrigger id={typeId} className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {types.map(({ value, label }) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>

      <div className="grid grid-cols-2 gap-4">
        <Field>
          <FieldLabel htmlFor={firstNameId}>{i18n.contacts.label.first_name}</FieldLabel>
          <Input
            id={firstNameId}
            name="firstName"
            autoComplete="given-name"
            defaultValue={contact?.firstName ?? undefined}
            {...testId(testIds.organizationContacts.firstName)}
          />
        </Field>

        <Field>
          <FieldLabel htmlFor={lastNameId}>
            {i18n.contacts.label.last_name} <span aria-hidden="true">*</span>
          </FieldLabel>
          <Input
            id={lastNameId}
            name="lastName"
            autoComplete="family-name"
            defaultValue={contact?.lastName}
            required
            {...testId(testIds.organizationContacts.lastName)}
          />
        </Field>
      </div>

      <Field>
        <FieldLabel htmlFor={companyNameId}>{i18n.contacts.label.company_name}</FieldLabel>
        <Input
          id={companyNameId}
          name="companyName"
          autoComplete="organization"
          defaultValue={contact?.companyName ?? undefined}
        />
      </Field>

      <Field>
        <FieldLabel htmlFor={emailId}>{i18n.core.label.email}</FieldLabel>
        <Input
          id={emailId}
          name="email"
          type="email"
          autoComplete="email"
          placeholder={EMAIL_PLACEHOLDER}
          defaultValue={contact?.email ?? undefined}
        />
      </Field>

      <Field>
        <FieldLabel htmlFor={phoneId}>{i18n.core.label.phone}</FieldLabel>
        <Input
          id={phoneId}
          name="phone"
          type="tel"
          autoComplete="tel"
          placeholder={PHONE_PLACEHOLDER}
          defaultValue={contact?.phone ?? undefined}
          {...testId(testIds.organizationContacts.phone)}
        />
      </Field>
    </>
  );
};
