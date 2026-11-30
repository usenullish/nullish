import { useActionState } from "react";
import { Navigate } from "react-router";
import type { Option } from "@usenullish/nullish-common";
import { type FormState, INIT_FORM_STATE } from "~/context/form/form";
import { buildUseNewProfileAction } from "~/context/form/new-profile.form";
import { NewProfileForm } from "~/components/billing/clients/new/new-profile-form";
import type { ApiWithClientIdArgs } from "~/lib/api/_clients";
import type { Api } from "@usenullish/nullish-schema/server";
import { useI18n } from "~/kit/i18n/i18n.context";
import { useNotify } from "~/kit/notifications/notify.hook";
import { useActionWithNotifyError } from "~/kit/data/form.hooks";
import { BillingPath } from "~/navigation";

export const NewProfile = ({
  clientId,
  organizationId,
  vatRates,
  bankRelations,
  defaultIncome,
}: ApiWithClientIdArgs & {
  organizationId: Api["Organizations"]["Client"]["Organization"]["id"];
  vatRates: Api["VatRates"]["Client"]["VatRate"][];
  bankRelations: Api["BankRelations"]["Client"]["BankRelation"][];
  defaultIncome: Option<Api["SystemAccounts"]["Client"]["SystemAccount"]>;
}) => {
  const { i18n } = useI18n();
  const { notifySuccess } = useNotify();

  const createAction = buildUseNewProfileAction({ clientId });

  const createWithToastAction = useActionWithNotifyError({
    action: async (prevState, formData) => {
      const state = await createAction(prevState, formData);

      if (state.name === "ready") {
        notifySuccess({ msg: i18n.billing_profiles.toast.create_success });
      }

      return state;
    },
    errorMsg: i18n.billing_profiles.toast.create_error,
  });

  const [state, onAction, pending] = useActionState<FormState, FormData>(
    createWithToastAction,
    INIT_FORM_STATE,
  );

  if (state.name === "ready") {
    return (
      <Navigate
        to={BillingPath.create({ organizationId }).to({ path: `/clients/${clientId}/profiles` })}
      />
    );
  }

  return (
    <NewProfileForm
      onAction={onAction}
      pending={pending}
      vatRates={vatRates}
      bankRelations={bankRelations}
      defaultIncome={defaultIncome}
    />
  );
};
