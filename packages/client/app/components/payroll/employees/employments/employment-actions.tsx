import { useState } from "react";
import { Link } from "react-router";
import type { Api } from "@usenullish/nullish-schema/server";
import { DropdownMenuItem } from "~/ui/components/dropdown-menu";
import { RecordActions } from "~/components/core/record-actions";
import { WriteGuard } from "~/components/auth/guards/write-guard";
import { DeleteEmployment } from "~/components/payroll/employees/employments/delete-employment";
import { useI18n } from "~/kit/i18n/i18n.context";

export const EmploymentActions = ({
  employment,
  employmentPath,
}: {
  employment: NonNullable<Api["Employments"]["Client"]["GetEmploymentResponse"]["employment"]>;
  employmentPath: string;
}) => {
  const { i18n } = useI18n();
  const [deleteOpen, setDeleteOpen] = useState(false);

  return (
    <RecordActions
      record={employment}
      items={
        <WriteGuard>
          <DropdownMenuItem render={<Link to={`${employmentPath}/edit`} />}>
            {i18n.core.action.edit}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => setDeleteOpen(true)}>
            {i18n.core.action.delete}
          </DropdownMenuItem>
        </WriteGuard>
      }
    >
      <DeleteEmployment employment={employment} open={deleteOpen} onOpenChange={setDeleteOpen} />
    </RecordActions>
  );
};
