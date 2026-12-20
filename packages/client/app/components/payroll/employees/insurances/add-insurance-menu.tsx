import { Link } from "react-router";
import { Plus } from "lucide-react";
import { Button } from "~/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "~/ui/components/dropdown-menu";
import { useEmployee } from "~/context/contexts/employee.context";
import { useOrganization } from "~/context/contexts/organization.context";
import { useI18n } from "~/kit/i18n/i18n.context";
import { PayrollPath } from "~/navigation";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

export const AddInsuranceMenu = () => {
  const { i18n } = useI18n();
  const organization = useOrganization();
  const employee = useEmployee();

  const employeePath = (path: `/${string}`) =>
    PayrollPath.create({ organizationId: organization.id }).toEmployee({
      employeeId: employee.id,
      path,
    });

  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button />} {...testId(testIds.employeeInsurances.add)}>
        <Plus />
        {i18n.core.action.add}
      </DropdownMenuTrigger>

      <DropdownMenuContent className="min-w-44" align="end">
        <DropdownMenuItem
          render={<Link to={employeePath("/insurances/new")} />}
          {...testId(testIds.employeeInsurances.addInsurance)}
        >
          {i18n.insurances.label.insurance}
        </DropdownMenuItem>
        <DropdownMenuItem
          render={<Link to={employeePath("/insurances/pension/new")} />}
          {...testId(testIds.employeeInsurances.addPension)}
        >
          {i18n.lexicon.payroll.contributions.occupational_pension}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
