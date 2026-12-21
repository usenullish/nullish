import { useActionState } from "react";
import { Navigate, type NavigateProps } from "react-router";
import type { Api } from "@usenullish/nullish-schema/server";
import { Button } from "~/ui/components/button";
import { Field, FieldGroup } from "~/ui/components/field";
import { type FormState, INIT_FORM_STATE } from "~/context/form/form";
import { buildUseNewEmployeeBankRelationAction } from "~/context/form/new-employee-bank-relation.form";
import { EmployeeBankRelationFields } from "~/components/payroll/employees/bank-relations/employee-bank-relation-fields";
import type { ApiWithEmployeeIdArgs } from "~/lib/api/_employees";
import { useI18n } from "~/kit/i18n/i18n.context";
import { useNotify } from "~/kit/notifications/notify.hook";
import { useActionWithNotifyError } from "~/kit/data/form.hooks";
import { buildFormSubmit } from "~/kit/utils/form.utils";
import { PayrollPath } from "~/navigation";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

export const NewEmployeeBankRelation = ({
  employeeId,
  organizationId,
  redirectTo,
  withTitle = true,
}: ApiWithEmployeeIdArgs & {
  organizationId: Api["Organizations"]["Client"]["Organization"]["id"];
  redirectTo?: Pick<NavigateProps, "to" | "state">;
  withTitle?: boolean;
}) => {
  const { i18n } = useI18n();
  const { notifySuccess } = useNotify();

  const createAction = buildUseNewEmployeeBankRelationAction({ employeeId });

  const createWithToastAction = useActionWithNotifyError({
    action: async (prevState, formData) => {
      const state = await createAction(prevState, formData);

      if (state.name === "ready") {
        notifySuccess({ msg: i18n.bank_relations.toast.create_success });
      }

      return state;
    },
    errorMsg: i18n.bank_relations.toast.create_error,
  });

  const [state, onAction, pending] = useActionState<FormState, FormData>(
    createWithToastAction,
    INIT_FORM_STATE,
  );

  if (state.name === "ready") {
    return (
      <Navigate
        {...(redirectTo ?? {
          to: PayrollPath.create({ organizationId }).toEmployee({
            employeeId,
            path: "/bank-relations",
          }),
        })}
      />
    );
  }

  return (
    <form onSubmit={buildFormSubmit({ onAction })} className="mx-auto w-full max-w-2xl py-10">
      <FieldGroup>
        {withTitle && (
          <h1 className="text-xs font-medium">{i18n.employee_bank_relations.action.add}</h1>
        )}

        <EmployeeBankRelationFields />

        <Field>
          <Button
            type="submit"
            disabled={pending}
            {...testId(testIds.employeeBankRelations.create)}
          >
            {pending
              ? i18n.employee_bank_relations.state.adding
              : i18n.employee_bank_relations.action.add}
          </Button>
        </Field>
      </FieldGroup>
    </form>
  );
};
