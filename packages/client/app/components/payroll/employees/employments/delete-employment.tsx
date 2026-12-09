import type { Api } from "@usenullish/nullish-schema/server";
import { DeleteRecord } from "~/components/core/delete-record";
import { EmploymentsService } from "~/lib/services/employees+employments.services";
import { useI18n } from "~/kit/i18n/i18n.context";

export const DeleteEmployment = ({
  employment: { id },
  open,
  onOpenChange,
}: {
  employment: Pick<
    NonNullable<Api["Employments"]["Client"]["GetEmploymentResponse"]["employment"]>,
    "id"
  >;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const { i18n } = useI18n();

  return (
    <DeleteRecord
      delete={() => EmploymentsService.create().delete({ id })}
      texts={{
        title: i18n.employments.text.delete_title,
        description: i18n.employments.text.delete_description,
        success: i18n.employments.toast.delete_success,
        error: i18n.employments.toast.delete_error,
      }}
      open={open}
      onOpenChange={onOpenChange}
    />
  );
};
