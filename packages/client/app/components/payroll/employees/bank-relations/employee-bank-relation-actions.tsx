import { useState } from "react";
import { Link } from "react-router";
import { isNullish } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { DropdownMenuItem } from "~/ui/components/dropdown-menu";
import { RecordActions } from "~/components/core/record-actions";
import { WriteGuard } from "~/components/auth/guards/write-guard";
import { DeleteEmployeeBankRelation } from "~/components/payroll/employees/bank-relations/delete-employee-bank-relation";
import { DisableEmployeeBankRelation } from "~/components/payroll/employees/bank-relations/disable-employee-bank-relation";
import { useI18n } from "~/kit/i18n/i18n.context";

export const EmployeeBankRelationActions = ({
  bankRelation,
  bankRelationPath,
}: {
  bankRelation: Api["EmployeeBankRelations"]["Client"]["EmployeeBankRelation"];
  bankRelationPath: string;
}) => {
  const { i18n } = useI18n();
  const [disableOpen, setDisableOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  return (
    <RecordActions
      record={bankRelation}
      items={
        <WriteGuard>
          <DropdownMenuItem render={<Link to={`${bankRelationPath}/edit`} />}>
            {i18n.core.action.edit}
          </DropdownMenuItem>
          {isNullish(bankRelation.disabledAt) && (
            <DropdownMenuItem onClick={() => setDisableOpen(true)}>
              {i18n.employee_bank_relations.action.disable}
            </DropdownMenuItem>
          )}
          <DropdownMenuItem onClick={() => setDeleteOpen(true)}>
            {i18n.core.action.delete}
          </DropdownMenuItem>
        </WriteGuard>
      }
    >
      <DisableEmployeeBankRelation
        bankRelation={bankRelation}
        open={disableOpen}
        onOpenChange={setDisableOpen}
      />
      <DeleteEmployeeBankRelation
        bankRelation={bankRelation}
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
      />
    </RecordActions>
  );
};
