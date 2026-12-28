import { useActionState } from "react";
import type { Api } from "@usenullish/nullish-schema/server";
import { useRevalidator } from "react-router";
import { useNavigateBack } from "~/kit/router/navigate-back.hooks";
import { type FormState, INIT_FORM_STATE } from "~/context/form/form";
import { ClientEditForm } from "~/components/billing/clients/edit/client-edit-form";
import { buildUseClientEditAction } from "~/context/form/client-edit.form";
import { useI18n } from "~/kit/i18n/i18n.context";
import { useNotify } from "~/kit/notifications/notify.hook";
import { useActionWithNotifyError } from "~/kit/data/form.hooks";
import { BillingPath } from "~/navigation";

export const ClientEdit = ({
  client,
  organizationId,
}: {
  client: NonNullable<Api["Clients"]["Client"]["GetClientResponse"]["client"]>;
  organizationId: Api["Organizations"]["Client"]["Organization"]["id"];
}) => {
  const { i18n } = useI18n();
  const { notifySuccess } = useNotify();
  const navigateBack = useNavigateBack();
  const { revalidate } = useRevalidator();

  const editAction = buildUseClientEditAction({ id: client.id });

  const editWithToastAction = useActionWithNotifyError({
    action: async (prevState, formData, context) => {
      const state = await editAction(prevState, formData, context);

      if (state.name === "ready") {
        await revalidate();
        notifySuccess({ msg: i18n.clients.toast.update_success });

        await navigateBack({
          fallback: BillingPath.create({ organizationId }).to({ path: `/clients/${client.id}` }),
        });
      }

      return state;
    },
    errorMsg: i18n.clients.toast.update_error,
  });

  const [, onAction, pending] = useActionState<FormState, FormData>(
    editWithToastAction,
    INIT_FORM_STATE,
  );

  return <ClientEditForm onAction={onAction} pending={pending} client={client} />;
};
