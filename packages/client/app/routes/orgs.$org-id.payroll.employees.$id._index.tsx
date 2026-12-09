import { useEmployee } from "~/context/contexts/employee.context";
import { EmployeeDetails } from "~/components/payroll/employees/details/employee-details";
import { EmployeeTabs } from "~/components/payroll/employees/tabs/employee-tabs";
import type { BreadcrumbHandle } from "~/kit/router/route-handle";
import { PayrollPath } from "~/navigation";

export const handle: BreadcrumbHandle = {
  breadcrumb: {
    back: ({ organizationId }) => PayrollPath.create({ organizationId }).to({ path: "/employees" }),
    label: ({ i18n }) => i18n.employees.text.details,
  },
};

// /orgs/:orgId/payroll/employees/:id
const EmployeeDetailsPage = () => {
  const employee = useEmployee();

  return (
    <>
      <EmployeeTabs />

      <EmployeeDetails employee={employee} />
    </>
  );
};

export default EmployeeDetailsPage;
