import type { Api } from "@usenullish/nullish-schema/server";
import { useActionState } from "react";
import { Navigate } from "react-router";
import { type FormState, INIT_FORM_STATE } from "~/context/form/form";
import { ContributionRateForm } from "~/components/settings/payroll/contributions/form/contribution-rate-form";
import { buildUseContributionRateEditAction } from "~/context/form/organization-contribution-rate-edit.form";
import { useI18n } from "~/kit/i18n/i18n.context";
import { useActionWithNotifyError } from "~/kit/data/form.hooks";
import { PayrollPath } from "~/navigation";

export const ContributionRateEdit = ({
  rate,
  organizationId,
}: {
  rate: Api["OrganizationContributionRates"]["Client"]["OrganizationContributionRate"];
  organizationId: Api["Organizations"]["Client"]["Organization"]["id"];
}) => {
  const { i18n } = useI18n();

  const editAction = useActionWithNotifyError({
    action: buildUseContributionRateEditAction({ rateId: rate.id }),
    errorMsg: i18n.contributions.toast.update_error,
  });

  const [state, onAction, pending] = useActionState<FormState, FormData>(
    editAction,
    INIT_FORM_STATE,
  );

  if (state.name === "ready") {
    return (
      <Navigate
        to={PayrollPath.create({ organizationId }).to({ path: "/settings/contributions" })}
      />
    );
  }

  return (
    <ContributionRateForm
      onAction={onAction}
      pending={pending}
      rate={rate}
      texts={{
        title: i18n.contributions.text.edit,
        submit: i18n.core.action.save,
        submitting: i18n.core.state.saving,
      }}
    />
  );
};
