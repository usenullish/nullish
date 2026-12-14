import type { Route } from "./+types/orgs.$org-id.payroll.employees.$id.employments.$employment-id.end";
import { isNullish } from "@usenullish/nullish-common";
import { Navigate } from "react-router";
import { EndEmployment } from "~/components/payroll/employees/employments/end-employment";
import { EmploymentsServer } from "~/context/server/employees+employments.server";
import { useEmployee } from "~/context/contexts/employee.context";
import { useOrganization } from "~/context/contexts/organization.context";
import type { RouteHandle } from "~/kit/router/route-handle";
import { PayrollPath } from "~/navigation";

export const handle: RouteHandle = {
  permission: { write: true },
  breadcrumb: {
    back: ({ organizationId, params }) =>
      PayrollPath.create({ organizationId }).toEmployee({
        employeeId: params.id ?? "",
        path: "/employments",
      }),
    label: ({ i18n }) => i18n.employments.text.end_title,
  },
};

export const loader = async (args: Route.LoaderArgs) => {
  return await EmploymentsServer.create().getEmployment(args);
};

// /orgs/:orgId/payroll/employees/:id/employments/:employmentId/end
const EndEmploymentPage = ({ loaderData }: Route.ComponentProps) => {
  const organization = useOrganization();
  const employee = useEmployee();

  const employmentsPath = PayrollPath.create({ organizationId: organization.id }).toEmployee({
    employeeId: employee.id,
    path: "/employments",
  });

  const employment = loaderData?.employment;

  if (isNullish(employment)) {
    return <Navigate to={employmentsPath} replace />;
  }

  return <EndEmployment employment={employment} employmentsPath={employmentsPath} />;
};

export default EndEmploymentPage;
