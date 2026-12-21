import { Button } from "~/ui/components/button";
import { Field, FieldGroup } from "~/ui/components/field";
import { EmployeeFields } from "~/components/payroll/employees/form/employee-fields";
import { EmployeesLimitAlert } from "~/components/payroll/employees/new/employees-limit-alert";
import { useI18n } from "~/kit/i18n/i18n.context";
import { buildFormSubmit } from "~/kit/utils/form.utils";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

export const NewEmployeeForm = ({
  onAction,
  pending,
}: {
  onAction: (payload: FormData) => void;
  pending: boolean;
}) => {
  const { i18n } = useI18n();

  return (
    <form onSubmit={buildFormSubmit({ onAction })} className="mx-auto w-full max-w-2xl py-10">
      <EmployeesLimitAlert />

      <FieldGroup>
        <EmployeeFields />

        <Field>
          <Button type="submit" disabled={pending} {...testId(testIds.employees.create)}>
            {pending ? i18n.employees.state.creating : i18n.employees.action.create}
          </Button>
        </Field>
      </FieldGroup>
    </form>
  );
};
