import type { Route } from "./+types/orgs.$org-id.payroll.employees.$id";
import { isNullish } from "@usenullish/nullish-common";
import { Navigate } from "react-router";
import { useOrganization } from "~/context/contexts/organization.context";
import { EmployeesServer } from "~/context/server/employees.server";
import { EmployeeDetails } from "~/components/payroll/employees/details/employee-details";
import type { BreadcrumbHandle } from "~/kit/router/route-handle";
import { PayrollPath } from "~/navigation";

export const handle: BreadcrumbHandle = {
  breadcrumb: {
    back: ({ organizationId }) => PayrollPath.create({ organizationId }).to({ path: "/employees" }),
    label: ({ i18n }) => i18n.employees.text.details,
  },
};

export const loader = async (args: Route.LoaderArgs) => {
  return EmployeesServer.create().getEmployee(args);
};

const EmployeePage = ({ loaderData }: Route.ComponentProps) => {
  const { id: organizationId } = useOrganization();
  const { employee } = loaderData ?? { employee: undefined };

  if (isNullish(employee)) {
    return <Navigate to={`/orgs/${organizationId}`} replace />;
  }

  return <EmployeeDetails employee={employee} />;
};

// /orgs/:orgId/payroll/employees/:id
export default EmployeePage;
