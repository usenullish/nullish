import { useActionState } from "react";
import type { Api } from "@usenullish/nullish-schema/server";
import { useRevalidator } from "react-router";
import { useNavigateBack } from "~/kit/router/navigate-back.hooks";
import { Button } from "~/ui/components/button";
import { Field, FieldGroup } from "~/ui/components/field";
import { type FormState, INIT_FORM_STATE } from "~/context/form/form";
import { EmployeeFields } from "~/components/payroll/employees/form/employee-fields";
import { buildUseEmployeeEditAction } from "~/context/form/employee-edit.form";
import { useI18n } from "~/kit/i18n/i18n.context";
import { useActionWithNotifyError } from "~/kit/data/form.hooks";
import { buildFormSubmit } from "~/kit/utils/form.utils";
import { PayrollPath } from "~/navigation";

export const EmployeeEdit = ({
  employee,
  organizationId,
}: {
  employee: NonNullable<Api["Employees"]["Client"]["GetEmployeeResponse"]["employee"]>;
  organizationId: Api["Organizations"]["Client"]["Organization"]["id"];
}) => {
  const { i18n } = useI18n();
  const navigateBack = useNavigateBack();
  const { revalidate } = useRevalidator();

  const editAction = buildUseEmployeeEditAction({ id: employee.id });

  const editWithNavigateAction = useActionWithNotifyError({
    action: async (prevState, formData) => {
      const state = await editAction(prevState, formData);

      if (state.name === "ready") {
        await revalidate();

        await navigateBack({
          fallback: PayrollPath.create({ organizationId }).to({
            path: `/employees/${employee.id}`,
          }),
        });
      }

      return state;
    },
    errorMsg: i18n.employees.toast.update_error,
  });

  const [, onAction, pending] = useActionState<FormState, FormData>(
    editWithNavigateAction,
    INIT_FORM_STATE,
  );

  return (
    <form onSubmit={buildFormSubmit({ onAction })} className="mx-auto w-full max-w-2xl py-10">
      <input type="hidden" name="version" value={employee.version} />

      <FieldGroup>
        <h1 className="text-xs font-medium">{i18n.employees.text.edit_title}</h1>

        <EmployeeFields employee={employee} />

        <Field>
          <Button type="submit" disabled={pending}>
            {pending ? i18n.core.state.saving : i18n.core.action.save}
          </Button>
        </Field>
      </FieldGroup>
    </form>
  );
};
