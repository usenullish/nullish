import type { Api } from "@usenullish/nullish-schema/server";
import { DeleteRecord } from "~/components/core/delete-record";
import { EmployeeBankRelationsService } from "~/lib/services/employees+bank-relations.services";
import { useI18n } from "~/kit/i18n/i18n.context";
import { replacePlaceholders } from "~/kit/i18n/i18n.utils";

export const DeleteEmployeeBankRelation = ({
  bankRelation: { id, name },
  open,
  onOpenChange,
}: {
  bankRelation: Pick<Api["EmployeeBankRelations"]["Client"]["EmployeeBankRelation"], "id" | "name">;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const { i18n } = useI18n();

  return (
    <DeleteRecord
      delete={() => EmployeeBankRelationsService.create().delete({ id })}
      texts={{
        title: replacePlaceholders(i18n.bank_relations.text.delete_title, { "{name}": name }),
        description: i18n.employee_bank_relations.text.delete_description,
        success: i18n.bank_relations.toast.delete_success,
        error: i18n.bank_relations.toast.delete_error,
      }}
      open={open}
      onOpenChange={onOpenChange}
    />
  );
};
