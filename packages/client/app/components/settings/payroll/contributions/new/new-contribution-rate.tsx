import { useActionState } from "react";
import type { Option } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { Navigate } from "react-router";
import { type FormState, INIT_FORM_STATE } from "~/context/form/form";
import type { StatutoryContributionRate } from "~/components/settings/payroll/contributions/form/contribution-rate-fields";
import { ContributionRateForm } from "~/components/settings/payroll/contributions/form/contribution-rate-form";
import { buildUseNewContributionRateAction } from "~/context/form/new-organization-contribution-rate.form";
import { useI18n } from "~/kit/i18n/i18n.context";
import { useActionWithNotifyError } from "~/kit/data/form.hooks";
import { PayrollPath } from "~/navigation";

export const NewContributionRate = ({
  organizationId,
  unemploymentInsuranceRate,
}: {
  organizationId: Api["Organizations"]["Client"]["Organization"]["id"];
  unemploymentInsuranceRate: Option<StatutoryContributionRate>;
}) => {
  const { i18n } = useI18n();

  const createAction = useActionWithNotifyError({
    action: buildUseNewContributionRateAction({ organizationId }),
    errorMsg: i18n.contributions.toast.create_error,
  });

  const [state, onAction, pending] = useActionState<FormState, FormData>(
    createAction,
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
      unemploymentInsuranceRate={unemploymentInsuranceRate}
      texts={{
        title: i18n.contributions.action.create,
        submit: i18n.contributions.action.create,
        submitting: i18n.contributions.state.creating,
      }}
    />
  );
};
