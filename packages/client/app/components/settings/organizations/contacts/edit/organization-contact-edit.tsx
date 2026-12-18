import type { Api } from "@usenullish/nullish-schema/server";
import { useActionState } from "react";
import { Navigate } from "react-router";
import { type FormState, INIT_FORM_STATE } from "~/context/form/form";
import { OrganizationContactForm } from "~/components/settings/organizations/contacts/form/organization-contact-form";
import { buildUseOrganizationContactEditAction } from "~/context/form/organization-contact-edit.form";
import { useI18n } from "~/kit/i18n/i18n.context";
import { useActionWithNotifyError } from "~/kit/data/form.hooks";
import { OrganizationPath } from "~/navigation";

export const OrganizationContactEdit = ({
  contact,
  organizationId,
}: {
  contact: Api["OrganizationContacts"]["Client"]["OrganizationContact"];
  organizationId: Api["Organizations"]["Client"]["Organization"]["id"];
}) => {
  const { i18n } = useI18n();

  const editAction = useActionWithNotifyError({
    action: buildUseOrganizationContactEditAction({ contactId: contact.id }),
    errorMsg: i18n.contacts.toast.update_error,
  });

  const [state, onAction, pending] = useActionState<FormState, FormData>(
    editAction,
    INIT_FORM_STATE,
  );

  if (state.name === "ready") {
    return (
      <Navigate
        to={OrganizationPath.create({ organizationId }).to({
          path: "/settings/organization/contacts",
        })}
      />
    );
  }

  return (
    <OrganizationContactForm
      onAction={onAction}
      pending={pending}
      contact={contact}
      texts={{
        title: i18n.contacts.text.edit_title,
        submit: i18n.core.action.save,
        submitting: i18n.core.state.saving,
      }}
    />
  );
};
