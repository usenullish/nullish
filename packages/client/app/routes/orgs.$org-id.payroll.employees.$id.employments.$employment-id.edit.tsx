import type { Route } from "./+types/orgs.$org-id.payroll.employees.$id.employments.$employment-id.edit";
import { isNullish } from "@usenullish/nullish-common";
import { Navigate } from "react-router";
import { EmploymentEdit } from "~/components/payroll/employees/employments/employment-edit";
import { EmploymentsServer } from "~/context/server/employees+employments.server";
import { WorkingSchedulesServer } from "~/context/server/working-schedules.server";
import { useEmployee } from "~/context/contexts/employee.context";
import { useOrganization } from "~/context/contexts/organization.context";
import type { RouteHandle } from "~/kit/router/route-handle";
import { PayrollPath } from "~/navigation";

export const handle: RouteHandle = {
  permission: { write: true },
  breadcrumb: {
    back: ({ organizationId, params }) =>
      PayrollPath.create({ organizationId }).to({
        path: `/employees/${params.id ?? ""}/employments`,
      }),
    label: ({ i18n }) => i18n.employments.text.edit_title,
  },
};

export const loader = async (args: Route.LoaderArgs) => {
  const [employment, workingSchedules] = await Promise.all([
    EmploymentsServer.create().getEmployment(args),
    WorkingSchedulesServer.create().listAll(args),
  ]);

  return { employment, workingSchedules };
};

// /orgs/:orgId/payroll/employees/:id/employments/:employmentId/edit
const EmploymentEditPage = ({ loaderData }: Route.ComponentProps) => {
  const organization = useOrganization();
  const employee = useEmployee();

  const employmentsPath = PayrollPath.create({ organizationId: organization.id }).to({
    path: `/employees/${employee.id}/employments`,
  });

  const employment = loaderData.employment?.employment;

  if (isNullish(employment)) {
    return <Navigate to={employmentsPath} replace />;
  }

  return (
    <EmploymentEdit
      employment={employment}
      employmentsPath={employmentsPath}
      workingSchedules={loaderData.workingSchedules?.data ?? []}
    />
  );
};

export default EmploymentEditPage;
