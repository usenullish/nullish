import type { Route } from "./+types/orgs.$org-id.payroll.employees.$id_.edit";
import { isNullish } from "@usenullish/nullish-common";
import { Navigate } from "react-router";
import { useOrganization } from "~/context/contexts/organization.context";
import { EmployeesServer } from "~/context/server/employees.server";
import { EmployeeEdit } from "~/components/payroll/employees/edit/employee-edit";
import type { RouteHandle } from "~/kit/router/route-handle";
import { PayrollPath } from "~/navigation";

export const handle: RouteHandle = {
  permission: { write: true },
  breadcrumb: {
    back: ({ organizationId, params }) =>
      PayrollPath.create({ organizationId }).to({ path: `/employees/${params.id ?? ""}` }),
    label: ({ i18n }) => i18n.employees.text.edit_title,
  },
};

export const loader = async (args: Route.LoaderArgs) => {
  return EmployeesServer.create().getEmployee(args);
};

const EmployeeEditPage = ({ loaderData }: Route.ComponentProps) => {
  const { id: organizationId } = useOrganization();
  const { employee } = loaderData ?? { employee: undefined };

  if (isNullish(employee)) {
    return <Navigate to={`/orgs/${organizationId}`} replace />;
  }

  return <EmployeeEdit organizationId={organizationId} employee={employee} />;
};

// /orgs/:orgId/payroll/employees/:id/edit
export default EmployeeEditPage;
