import { Button } from "~/ui/components/button";
import { Field, FieldGroup } from "~/ui/components/field";
import { EmployeeFields } from "~/components/payroll/employees/form/employee-fields";
import { CreateMore } from "~/components/core/create-more";
import { useI18n } from "~/kit/i18n/i18n.context";
import { buildFormSubmit } from "~/kit/utils/form.utils";

export const NewEmployeeForm = ({
  onAction,
  pending,
  createMore,
  onCreateMoreChange,
}: {
  onAction: (payload: FormData) => void;
  pending: boolean;
  createMore: boolean;
  onCreateMoreChange: (checked: boolean) => void;
}) => {
  const { i18n } = useI18n();

  return (
    <form onSubmit={buildFormSubmit({ onAction })} className="mx-auto w-full max-w-2xl py-10">
      <FieldGroup>
        <h1 className="text-xs font-medium">{i18n.employees.action.create}</h1>

        <EmployeeFields />

        <Field className="flex-col-reverse">
          <CreateMore checked={createMore} onCheckedChange={onCreateMoreChange} />

          <Button type="submit" disabled={pending}>
            {pending ? i18n.employees.state.creating : i18n.employees.action.create}
          </Button>
        </Field>
      </FieldGroup>
    </form>
  );
};
