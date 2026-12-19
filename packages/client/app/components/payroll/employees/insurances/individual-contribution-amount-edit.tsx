import { useActionState } from "react";
import type { Api } from "@usenullish/nullish-schema/server";
import { useNavigateBack } from "~/kit/router/navigate-back.hooks";
import { type FormState, INIT_FORM_STATE } from "~/context/form/form";
import { buildUseIndividualContributionAmountEditAction } from "~/context/form/individual-contribution-amount-edit.form";
import { IndividualContributionAmountForm } from "~/components/payroll/employees/insurances/individual-contribution-amount-form";
import { useI18n } from "~/kit/i18n/i18n.context";
import { useNotify } from "~/kit/notifications/notify.hook";
import { useActionWithNotifyError } from "~/kit/data/form.hooks";

export const IndividualContributionAmountEdit = ({
  amount,
  insurancesPath,
}: {
  amount: Api["IndividualContributionAmounts"]["Client"]["IndividualContributionAmount"];
  insurancesPath: string;
}) => {
  const { i18n } = useI18n();
  const { notifySuccess } = useNotify();
  const navigateBack = useNavigateBack();

  const editAction = buildUseIndividualContributionAmountEditAction({ amount });

  const editWithToastAction = useActionWithNotifyError({
    action: async (prevState, formData) => {
      const state = await editAction(prevState, formData);

      if (state.name === "ready") {
        notifySuccess({ msg: i18n.insurances.toast.update_success });

        await navigateBack({ fallback: insurancesPath });
      }

      return state;
    },
    errorMsg: i18n.insurances.toast.update_error,
  });

  const [, onAction, pending] = useActionState<FormState, FormData>(
    editWithToastAction,
    INIT_FORM_STATE,
  );

  return (
    <IndividualContributionAmountForm
      onAction={onAction}
      pending={pending}
      amount={amount}
      texts={{
        title: i18n.insurances.text.edit_title,
        submit: i18n.core.action.save,
        submitting: i18n.core.state.saving,
      }}
    />
  );
};
