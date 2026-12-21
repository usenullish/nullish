import type { Api } from "@usenullish/nullish-schema/server";
import { DeleteRecord } from "~/components/core/delete-record";
import { EmployeesService } from "~/lib/services/employees.services";
import { useI18n } from "~/kit/i18n/i18n.context";
import { replacePlaceholders } from "~/kit/i18n/i18n.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

export const DeleteEmployee = ({
  employee: { id, firstName, lastName },
  open,
  onOpenChange,
  onDeleted,
}: {
  employee: Pick<
    NonNullable<Api["Employees"]["Client"]["GetEmployeeResponse"]["employee"]>,
    "id" | "firstName" | "lastName"
  >;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDeleted?: () => Promise<void>;
}) => {
  const { i18n } = useI18n();

  return (
    <DeleteRecord
      delete={() => EmployeesService.create().delete({ id })}
      texts={{
        title: replacePlaceholders(i18n.employees.text.delete_title, {
          "{name}": `${firstName} ${lastName}`,
        }),
        description: i18n.employees.text.delete_description,
        success: i18n.employees.toast.delete_success,
        error: i18n.employees.toast.delete_error,
      }}
      open={open}
      onOpenChange={onOpenChange}
      onDeleted={onDeleted}
      testId={`${testIds.employees.delete}-confirm`}
    />
  );
};
