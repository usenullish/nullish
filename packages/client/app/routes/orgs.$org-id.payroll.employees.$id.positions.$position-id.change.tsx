import type { Route } from "./+types/orgs.$org-id.payroll.employees.$id.positions.$position-id.change";
import { isNullish } from "@usenullish/nullish-common";
import { Navigate } from "react-router";
import { ChangePosition } from "~/components/payroll/employees/positions/change-position";
import { PositionsServer } from "~/context/server/employments+positions.server";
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
    label: ({ i18n }) => i18n.positions.text.change_title,
  },
};

export const loader = async (args: Route.LoaderArgs) => {
  const [position, workingSchedules] = await Promise.all([
    PositionsServer.create().getPosition(args),
    WorkingSchedulesServer.create().listAll(args),
  ]);

  return { position, workingSchedules };
};

// /orgs/:orgId/payroll/employees/:id/positions/:positionId/change
const ChangePositionPage = ({ loaderData }: Route.ComponentProps) => {
  const organization = useOrganization();
  const employee = useEmployee();

  const employmentsPath = PayrollPath.create({ organizationId: organization.id }).to({
    path: `/employees/${employee.id}/employments`,
  });

  const position = loaderData.position?.position;

  if (isNullish(position)) {
    return <Navigate to={employmentsPath} replace />;
  }

  return (
    <ChangePosition
      position={position}
      employmentsPath={employmentsPath}
      workingSchedules={loaderData.workingSchedules?.data ?? []}
    />
  );
};

export default ChangePositionPage;
