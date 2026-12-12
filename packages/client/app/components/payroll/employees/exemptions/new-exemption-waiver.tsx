import { useActionState } from "react";
import { Navigate, type NavigateProps } from "react-router";
import type { Api } from "@usenullish/nullish-schema/server";
import type { Nullish } from "@usenullish/nullish-common";
import { type FormState, INIT_FORM_STATE } from "~/context/form/form";
import { buildUseNewExemptionWaiverAction } from "~/context/form/new-exemption-waiver.form";
import { ExemptionWaiverForm } from "~/components/payroll/employees/exemptions/exemption-waiver-form";
import { useI18n } from "~/kit/i18n/i18n.context";
import { useActionWithNotifyError } from "~/kit/data/form.hooks";

export const NewExemptionWaiver = ({
  employment,
  waivers,
  employeeAge,
  currentYear,
  redirectTo,
}: {
  employment: Api["Employments"]["Client"]["GetEmploymentsResponse"]["data"][number];
  waivers: Api["ExemptionWaivers"]["Client"]["ExemptionWaiver"][];
  employeeAge: Nullish<Api["EmployeeAges"]["Client"]["EmployeeAge"]>;
  currentYear: number;
  redirectTo: Pick<NavigateProps, "to" | "state">;
}) => {
  const { i18n } = useI18n();

  const createAction = useActionWithNotifyError({
    action: buildUseNewExemptionWaiverAction({ employmentId: employment.id }),
    errorMsg: i18n.exemptions.toast.create_error,
  });

  const [state, onAction, pending] = useActionState<FormState, FormData>(
    createAction,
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
      onAction={onAction}
      pending={pending}
      texts={{
        title: i18n.exemptions.action.add,
        submit: i18n.exemptions.action.add,
        submitting: i18n.exemptions.state.adding,
      }}
    />
  );
};
