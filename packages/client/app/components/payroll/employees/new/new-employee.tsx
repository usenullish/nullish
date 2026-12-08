import { useActionState } from "react";
import type { Api } from "@usenullish/nullish-schema/server";
import { Navigate } from "react-router";
import { type FormState, INIT_FORM_STATE } from "~/context/form/form";
import { NewEmployeeForm } from "~/components/payroll/employees/new/new-employee-form";
import { buildUseNewEmployeeAction } from "~/context/form/new-employee.form";
import { useI18n } from "~/kit/i18n/i18n.context";
import { useActionWithNotifyError } from "~/kit/data/form.hooks";
import { PayrollPath } from "~/navigation";

type CreatedEmployee = Api["Employees"]["Client"]["CreateEmployeeResponse"];

export const NewEmployee = ({
  organizationId,
}: {
  organizationId: Api["Organizations"]["Client"]["Organization"]["id"];
}) => {
  const { i18n } = useI18n();

  const createAction = useActionWithNotifyError<CreatedEmployee>({
    action: buildUseNewEmployeeAction({ organizationId }),
    errorMsg: i18n.employees.toast.create_error,
  });

  const [state, onAction, pending] = useActionState<FormState<CreatedEmployee>, FormData>(
    createAction,
    INIT_FORM_STATE,
  );

  if (state.name === "ready") {
    const {
      result: {
        employee: { id: employeeId },
      },
    } = state;

    return (
      <Navigate
        to={PayrollPath.create({ organizationId }).to({ path: `/employees/${employeeId}` })}
      />
    );
  }

  return <NewEmployeeForm onAction={onAction} pending={pending} />;
};
