import { useActionState } from "react";
import type { Nullable } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { useNavigateBack } from "~/kit/router/navigate-back.hooks";
import { type FormState, INIT_FORM_STATE } from "~/context/form/form";
import { OrganizationContactForm } from "~/components/settings/organizations/contacts/form/organization-contact-form";
import { buildUseNewOrganizationContactAction } from "~/context/form/new-organization-contact.form";
import { useI18n } from "~/kit/i18n/i18n.context";
import { useActionWithNotifyError } from "~/kit/data/form.hooks";
import { OrganizationPath } from "~/navigation";

export const NewOrganizationContact = ({
  organizationId,
  preselected,
}: {
  organizationId: Api["Organizations"]["Client"]["Organization"]["id"];
  preselected: Nullable<string>;
}) => {
  const { i18n } = useI18n();
  const navigateBack = useNavigateBack();

  const newAction = buildUseNewOrganizationContactAction({ organizationId });

  const createAction = useActionWithNotifyError({
    action: async (prevState, formData) => {
      const state = await newAction(prevState, formData);

      if (state.name === "ready") {
        await navigateBack({
          fallback: OrganizationPath.create({ organizationId }).to({
            path: "/settings/organization/contacts",
          }),
        });
      }

      return state;
    },
    errorMsg: i18n.contacts.toast.create_error,
  });

  const [, onAction, pending] = useActionState<FormState, FormData>(createAction, INIT_FORM_STATE);

  return (
    <OrganizationContactForm
      onAction={onAction}
      pending={pending}
      preselected={preselected}
      texts={{
        title: i18n.contacts.action.create,
        submit: i18n.contacts.action.create,
        submitting: i18n.contacts.state.creating,
      }}
    />
  );
};
