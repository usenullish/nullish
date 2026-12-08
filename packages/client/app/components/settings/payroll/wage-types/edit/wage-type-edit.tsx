import type { Api } from "@usenullish/nullish-schema/server";
import { useActionState } from "react";
import { Navigate } from "react-router";
import { type FormState, INIT_FORM_STATE } from "~/context/form/form";
import { WageTypeForm } from "~/components/settings/payroll/wage-types/form/wage-type-form";
import { buildUseWageTypeEditAction } from "~/context/form/wage-type-edit.form";
import { useI18n } from "~/kit/i18n/i18n.context";
import { useActionWithNotifyError } from "~/kit/data/form.hooks";
import { PayrollPath } from "~/navigation";

export const WageTypeEdit = ({
  wageType,
  organizationId,
}: {
  wageType: Api["WageTypes"]["Client"]["WageType"];
  organizationId: Api["Organizations"]["Client"]["Organization"]["id"];
}) => {
  const { i18n } = useI18n();

  const editAction = useActionWithNotifyError({
    action: buildUseWageTypeEditAction({ wageTypeId: wageType.id }),
    errorMsg: i18n.wage_types.toast.update_error,
  });

  const [state, onAction, pending] = useActionState<FormState, FormData>(
    editAction,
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
      wageType={wageType}
      texts={{
        title: i18n.wage_types.text.edit,
        submit: i18n.core.action.save,
        submitting: i18n.core.state.saving,
      }}
    />
  );
};
