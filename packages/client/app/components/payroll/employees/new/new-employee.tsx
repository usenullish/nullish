import { useActionState } from "react";
import type { Api } from "@usenullish/nullish-schema/server";
import { Navigate, useRevalidator } from "react-router";
import { type FormState, INIT_FORM_STATE } from "~/context/form/form";
import { NewEmployeeForm } from "~/components/payroll/employees/new/new-employee-form";
import { buildUseNewEmployeeAction } from "~/context/form/new-employee.form";
import { useI18n } from "~/kit/i18n/i18n.context";
import { useActionWithNotifyError, useCreateMore } from "~/kit/data/form.hooks";
import { PayrollPath } from "~/navigation";
import { useNotify } from "~/kit/notifications/notify.hook";
import { replacePlaceholders } from "~/kit/i18n/i18n.utils";

type CreatedEmployee = Api["Employees"]["Client"]["CreateEmployeeResponse"];

export const NewEmployee = ({
  organizationId,
}: {
  organizationId: Api["Organizations"]["Client"]["Organization"]["id"];
}) => {
  const { i18n } = useI18n();
  const { revalidate } = useRevalidator();
  const { notifySuccess } = useNotify();

  const { createMore, setCreateMore, formKey, created, onCreated } = useCreateMore();

  const createAction = buildUseNewEmployeeAction({ organizationId });

  const createOrMoreAction = useActionWithNotifyError<CreatedEmployee>({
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

      const msg = replacePlaceholders(i18n.core.text.created, {
        "{name}": `${firstName} ${lastName}`,
      });

      notifySuccess({ msg });

      if (!createMore) {
        return state;
      }

      await revalidate();
      onCreated({ msg });

      return INIT_FORM_STATE;
    },
    errorMsg: i18n.employees.toast.create_error,
  });

  const [state, onAction, pending] = useActionState<FormState<CreatedEmployee>, FormData>(
    createOrMoreAction,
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

  return (
    <NewEmployeeForm
      key={formKey}
      onAction={onAction}
      pending={pending}
      createMore={createMore}
      onCreateMoreChange={setCreateMore}
      created={created}
    />
  );
};
