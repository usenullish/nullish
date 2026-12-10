import { useActionState } from "react";
import type { Api } from "@usenullish/nullish-schema/server";
import { Navigate } from "react-router";
import { type FormState, INIT_FORM_STATE } from "~/context/form/form";
import { NewEmployeeForm } from "~/components/payroll/employees/new/new-employee-form";
import { employeeWizardPath } from "~/components/payroll/employees/wizard/employee-wizard-step";
import { buildUseNewEmployeeAction } from "~/context/form/new-employee.form";
import { useI18n } from "~/kit/i18n/i18n.context";
import { useActionWithNotifyError } from "~/kit/data/form.hooks";
import { useNotify } from "~/kit/notifications/notify.hook";
import { replacePlaceholders } from "~/kit/i18n/i18n.utils";

type CreatedEmployee = Api["Employees"]["Client"]["CreateEmployeeResponse"];

export const NewEmployee = ({
  organizationId,
}: {
  organizationId: Api["Organizations"]["Client"]["Organization"]["id"];
}) => {
  const { i18n } = useI18n();
  const { notifySuccess } = useNotify();
  const createAction = buildUseNewEmployeeAction({ organizationId });

  const createWithToastAction = useActionWithNotifyError<CreatedEmployee>({
    action: async (prevState, formData) => {
      const state = await createAction(prevState, formData);

      if (state.name !== "ready") {
        return state;
      }

      const {
        result: {
          employee: { firstName, lastName },
        },
      } = state;

      notifySuccess({
        msg: replacePlaceholders(i18n.core.text.created, {
          "{name}": `${firstName} ${lastName}`,
        }),
      });

      return state;
    },
    errorMsg: i18n.employees.toast.create_error,
  });

  const [state, onAction, pending] = useActionState<FormState<CreatedEmployee>, FormData>(
    createWithToastAction,
    INIT_FORM_STATE,
  );

  if (state.name === "ready") {
    return (
      <Navigate
        to={employeeWizardPath({
          organizationId,
          employeeId: state.result.employee.id,
          step: "bank",
        })}
      />
    );
  }

  return <NewEmployeeForm onAction={onAction} pending={pending} />;
};
