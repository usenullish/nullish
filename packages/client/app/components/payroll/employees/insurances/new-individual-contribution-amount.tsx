import { useActionState } from "react";
import type { To } from "react-router";
import { useNavigateBack } from "~/kit/router/navigate-back.hooks";
import { type FormState, INIT_FORM_STATE } from "~/context/form/form";
import { buildUseNewIndividualContributionAmountAction } from "~/context/form/new-individual-contribution-amount.form";
import { IndividualContributionAmountForm } from "~/components/payroll/employees/insurances/individual-contribution-amount-form";
import type { ApiWithEmploymentIdArgs } from "~/lib/api/_employees";
import { useI18n } from "~/kit/i18n/i18n.context";
import { useActionWithNotifyError } from "~/kit/data/form.hooks";

export const NewIndividualContributionAmount = ({
  employmentId,
  fallback,
}: ApiWithEmploymentIdArgs & { fallback: To }) => {
  const { i18n } = useI18n();
  const navigateBack = useNavigateBack();

  const newAction = buildUseNewIndividualContributionAmountAction({ employmentId });

  const createAction = useActionWithNotifyError({
    action: async (prevState, formData) => {
      const state = await newAction(prevState, formData);

      if (state.name === "ready") {
        await navigateBack({ fallback });
      }

      return state;
    },
    errorMsg: i18n.insurances.toast.create_error,
  });

  const [, onAction, pending] = useActionState<FormState, FormData>(createAction, INIT_FORM_STATE);

  return (
    <IndividualContributionAmountForm
      onAction={onAction}
      pending={pending}
      texts={{
        title: i18n.insurances.action.add_amount,
        submit: i18n.insurances.action.add_amount,
        submitting: i18n.insurances.state.adding,
      }}
    />
  );
};
