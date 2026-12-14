import type { Route } from "./+types/orgs.$org-id.payroll.employees.$id.employments.new";
import { NewEmployment } from "~/components/payroll/employees/employments/new-employment";
import { WorkingSchedulesServer } from "~/context/server/working-schedules.server";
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
        path: `/employments`,
      }),
    label: ({ i18n }) => i18n.employments.action.add,
  },
};

export const loader = async (args: Route.LoaderArgs) => {
  return await WorkingSchedulesServer.create().listAll(args);
};

// /orgs/:orgId/payroll/employees/:id/employments/new
const NewEmploymentPage = ({ loaderData }: Route.ComponentProps) => {
  const { id: organizationId } = useOrganization();
  const { id: employeeId } = useEmployee();

  return (
    <NewEmployment
      organizationId={organizationId}
      employeeId={employeeId}
      workingSchedules={loaderData?.data ?? []}
    />
  );
};

export default NewEmploymentPage;
