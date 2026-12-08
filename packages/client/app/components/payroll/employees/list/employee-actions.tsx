import { useState } from "react";
import { Link } from "react-router";
import type { Api } from "@usenullish/nullish-schema/server";
import { DropdownMenuItem } from "~/ui/components/dropdown-menu";
import { RecordActions } from "~/components/core/record-actions";
import { DeleteEmployee } from "~/components/payroll/employees/delete/delete-employee";
import { useI18n } from "~/kit/i18n/i18n.context";
import { WriteGuard } from "~/components/auth/guards/write-guard";

export const EmployeeActions = ({
  employee,
  employeePath,
}: {
  employee: Api["Employees"]["Client"]["GetEmployeesResponse"]["data"][number];
  employeePath: string;
}) => {
  const { i18n } = useI18n();
  const [deleteOpen, setDeleteOpen] = useState(false);

  return (
    <RecordActions
      record={employee}
      items={
        <>
          <DropdownMenuItem render={<Link to={employeePath} />}>
            {i18n.core.action.open}
          </DropdownMenuItem>
          <WriteGuard>
            <DropdownMenuItem render={<Link to={`${employeePath}/edit`} />}>
              {i18n.core.action.edit}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setDeleteOpen(true)}>
              {i18n.core.action.delete}
            </DropdownMenuItem>
          </WriteGuard>
        </>
      }
    >
      <DeleteEmployee employee={employee} open={deleteOpen} onOpenChange={setDeleteOpen} />
    </RecordActions>
  );
};
