import { useActionState } from "react";
import { Navigate, type NavigateProps } from "react-router";
import type { Api } from "@usenullish/nullish-schema/server";
import type { Nullish } from "@usenullish/nullish-common";
import { type FormState, INIT_FORM_STATE } from "~/context/form/form";
import { buildUseExemptionWaiverEditAction } from "~/context/form/exemption-waiver-edit.form";
import { ExemptionWaiverForm } from "~/components/payroll/employees/exemptions/exemption-waiver-form";
import { useI18n } from "~/kit/i18n/i18n.context";
import { useActionWithNotifyError } from "~/kit/data/form.hooks";

export const ExemptionWaiverEdit = ({
  waiver,
  employment,
  waivers,
  employeeAge,
  currentYear,
  redirectTo,
}: {
  waiver: Api["ExemptionWaivers"]["Client"]["ExemptionWaiver"];
  employment: Api["Employments"]["Client"]["GetEmploymentsResponse"]["data"][number];
  waivers: Api["ExemptionWaivers"]["Client"]["ExemptionWaiver"][];
  employeeAge: Nullish<Api["EmployeeAges"]["Client"]["EmployeeAge"]>;
  currentYear: number;
  redirectTo: Pick<NavigateProps, "to" | "state">;
}) => {
  const { i18n } = useI18n();

  const editAction = useActionWithNotifyError({
    action: buildUseExemptionWaiverEditAction({ id: waiver.id }),
    errorMsg: i18n.exemptions.toast.update_error,
  });

  const [state, onAction, pending] = useActionState<FormState, FormData>(
    editAction,
    INIT_FORM_STATE,
  );

  if (state.name === "ready") {
    return <Navigate {...redirectTo} />;
  }

  return (
    <ExemptionWaiverForm
      employment={employment}
      waivers={waivers}
      employeeAge={employeeAge}
      currentYear={currentYear}
      waiver={waiver}
      onAction={onAction}
      pending={pending}
      texts={{
        title: i18n.exemptions.text.edit,
        submit: i18n.core.action.save,
        submitting: i18n.core.state.saving,
      }}
    />
  );
};
