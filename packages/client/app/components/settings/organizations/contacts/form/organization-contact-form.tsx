import type { Nullable } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { Button } from "~/ui/components/button";
import { Field, FieldGroup } from "~/ui/components/field";
import { OrganizationContactFields } from "~/components/settings/organizations/contacts/form/organization-contact-fields";
import { VersionInput } from "~/components/core/version-input";
import { buildFormSubmit } from "~/kit/utils/form.utils";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

export const OrganizationContactForm = ({
  onAction,
  pending,
  contact,
  preselected,
  texts: { title, submit, submitting },
}: {
  onAction: (payload: FormData) => void;
  pending: boolean;
  contact?: Api["OrganizationContacts"]["Client"]["OrganizationContact"];
  preselected?: Nullable<string>;
  texts: { title: string; submit: string; submitting: string };
}) => (
  <form onSubmit={buildFormSubmit({ onAction })} className="mx-auto w-full max-w-2xl py-10">
    {contact !== undefined && <VersionInput version={contact.version} />}

    <FieldGroup>
      <h1 className="text-xs font-medium">{title}</h1>

      <OrganizationContactFields contact={contact} preselected={preselected} />

      <Field>
        <Button type="submit" disabled={pending} {...testId(testIds.organizationContacts.submit)}>
          {pending ? submitting : submit}
        </Button>
      </Field>
    </FieldGroup>
  </form>
);
