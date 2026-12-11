import type { Api } from "@usenullish/nullish-schema/server";
import { useActionState } from "react";
import { Navigate } from "react-router";
import { type FormState, INIT_FORM_STATE } from "~/context/form/form";
import { StatutoryAdminCostRateForm } from "~/components/settings/payroll/admin-costs/form/statutory-admin-cost-rate-form";
import { buildUseStatutoryAdminCostRateEditAction } from "~/context/form/statutory-admin-cost-rate-edit.form";
import { useI18n } from "~/kit/i18n/i18n.context";
import { useActionWithNotifyError } from "~/kit/data/form.hooks";
import { PayrollPath } from "~/navigation";

export const StatutoryAdminCostRateEdit = ({
  rate,
  organizationId,
}: {
  rate: Api["StatutoryAdminCostRates"]["Client"]["StatutoryAdminCostRate"];
  organizationId: Api["Organizations"]["Client"]["Organization"]["id"];
}) => {
  const { i18n } = useI18n();

  const editAction = useActionWithNotifyError({
    action: buildUseStatutoryAdminCostRateEditAction({ rateId: rate.id }),
    errorMsg: i18n.admin_costs.toast.update_error,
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
    <StatutoryAdminCostRateForm
      onAction={onAction}
      pending={pending}
      rate={rate}
      texts={{
        title: i18n.admin_costs.text.edit,
        submit: i18n.core.action.save,
        submitting: i18n.core.state.saving,
      }}
    />
  );
};
