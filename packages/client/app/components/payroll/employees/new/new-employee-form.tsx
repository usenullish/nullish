import { Button } from "~/ui/components/button";
import { Field, FieldGroup } from "~/ui/components/field";
import { EmployeeFields } from "~/components/payroll/employees/form/employee-fields";
import { CreateMore, CreateMoreTitle } from "~/components/core/create-more";
import type { Option } from "@usenullish/nullish-common";
import { useI18n } from "~/kit/i18n/i18n.context";
import { buildFormSubmit } from "~/kit/utils/form.utils";

export const NewEmployeeForm = ({
  onAction,
  pending,
  createMore,
  onCreateMoreChange,
  created,
}: {
  onAction: (payload: FormData) => void;
  pending: boolean;
  createMore: boolean;
  onCreateMoreChange: (checked: boolean) => void;
  created: Option<string>;
}) => {
  const { i18n } = useI18n();

  return (
    <form onSubmit={buildFormSubmit({ onAction })} className="mx-auto w-full max-w-2xl py-10">
      <FieldGroup>
        <CreateMoreTitle title={i18n.employees.action.create} created={created} />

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
