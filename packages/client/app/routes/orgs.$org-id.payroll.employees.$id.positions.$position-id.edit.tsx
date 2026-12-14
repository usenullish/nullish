import type { Route } from "./+types/orgs.$org-id.payroll.employees.$id.positions.$position-id.edit";
import { isNullish } from "@usenullish/nullish-common";
import { Navigate } from "react-router";
import { PositionEdit } from "~/components/payroll/employees/positions/position-edit";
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
      PayrollPath.create({ organizationId }).toEmployee({
        employeeId: params.id ?? "",
        path: "/employments",
      }),
    label: ({ i18n }) => i18n.positions.text.edit_title,
  },
};

export const loader = async (args: Route.LoaderArgs) => {
  const [position, workingSchedules] = await Promise.all([
    PositionsServer.create().getPosition(args),
    WorkingSchedulesServer.create().listAll(args),
  ]);

  return { position, workingSchedules };
};

// /orgs/:orgId/payroll/employees/:id/positions/:positionId/edit
const PositionEditPage = ({ loaderData }: Route.ComponentProps) => {
  const organization = useOrganization();
  const employee = useEmployee();

  const employmentsPath = PayrollPath.create({ organizationId: organization.id }).toEmployee({
    employeeId: employee.id,
    path: "/employments",
  });

  const position = loaderData.position?.position;

  if (isNullish(position)) {
    return <Navigate to={employmentsPath} replace />;
  }

  return (
    <PositionEdit
      position={position}
      employmentsPath={employmentsPath}
      workingSchedules={loaderData.workingSchedules?.data ?? []}
    />
  );
};

export default PositionEditPage;
