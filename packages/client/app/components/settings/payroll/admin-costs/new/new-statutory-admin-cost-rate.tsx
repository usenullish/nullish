import { useActionState } from "react";
import type { Api } from "@usenullish/nullish-schema/server";
import { Navigate } from "react-router";
import { type FormState, INIT_FORM_STATE } from "~/context/form/form";
import { StatutoryAdminCostRateForm } from "~/components/settings/payroll/admin-costs/form/statutory-admin-cost-rate-form";
import { buildUseNewStatutoryAdminCostRateAction } from "~/context/form/new-statutory-admin-cost-rate.form";
import { useI18n } from "~/kit/i18n/i18n.context";
import { useActionWithNotifyError } from "~/kit/data/form.hooks";
import { PayrollPath } from "~/navigation";

export const NewStatutoryAdminCostRate = ({
  organizationId,
}: {
  organizationId: Api["Organizations"]["Client"]["Organization"]["id"];
}) => {
  const { i18n } = useI18n();

  const createAction = useActionWithNotifyError({
    action: buildUseNewStatutoryAdminCostRateAction({ organizationId }),
    errorMsg: i18n.admin_costs.toast.create_error,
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
    <StatutoryAdminCostRateForm
      onAction={onAction}
      pending={pending}
      texts={{
        title: i18n.admin_costs.action.create,
        submit: i18n.admin_costs.action.create,
        submitting: i18n.contributions.state.creating,
      }}
    />
  );
};
