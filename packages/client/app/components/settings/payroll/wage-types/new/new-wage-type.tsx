import { useActionState } from "react";
import type { Api } from "@usenullish/nullish-schema/server";
import { Navigate } from "react-router";
import { type FormState, INIT_FORM_STATE } from "~/context/form/form";
import { WageTypeForm } from "~/components/settings/payroll/wage-types/form/wage-type-form";
import { buildUseNewWageTypeAction } from "~/context/form/new-wage-type.form";
import { useI18n } from "~/kit/i18n/i18n.context";
import { useActionWithNotifyError } from "~/kit/data/form.hooks";
import { PayrollPath } from "~/navigation";

export const NewWageType = ({
  organizationId,
}: {
  organizationId: Api["Organizations"]["Client"]["Organization"]["id"];
}) => {
  const { i18n } = useI18n();

  const createAction = useActionWithNotifyError({
    action: buildUseNewWageTypeAction({ organizationId }),
    errorMsg: i18n.wage_types.toast.create_error,
  });

  const [state, onAction, pending] = useActionState<FormState, FormData>(
    createAction,
    INIT_FORM_STATE,
  );

  if (state.name === "ready") {
    return (
      <Navigate to={PayrollPath.create({ organizationId }).to({ path: "/settings/wage-types" })} />
    );
  }

  return (
    <WageTypeForm
      onAction={onAction}
      pending={pending}
      texts={{
        title: i18n.wage_types.action.create,
        submit: i18n.wage_types.action.create,
        submitting: i18n.wage_types.state.creating,
      }}
    />
  );
};
