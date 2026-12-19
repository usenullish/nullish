import { useState } from "react";
import { Link } from "react-router";
import type { Api } from "@usenullish/nullish-schema/server";
import { DropdownMenuItem } from "~/ui/components/dropdown-menu";
import { RecordActions } from "~/components/core/record-actions";
import { DeleteEmployee } from "~/components/payroll/employees/delete/delete-employee";
import { useI18n } from "~/kit/i18n/i18n.context";
import { WriteGuard } from "~/components/auth/guards/write-guard";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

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
      testId={testIds.employees.actions}
      items={
        <>
          <DropdownMenuItem render={<Link to={employeePath} />} {...testId(testIds.employees.open)}>
            {i18n.core.action.open}
          </DropdownMenuItem>
          <WriteGuard>
            <DropdownMenuItem render={<Link to={`${employeePath}/edit`} />}>
              {i18n.core.action.edit}
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => setDeleteOpen(true)}
              {...testId(testIds.employees.delete)}
            >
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
