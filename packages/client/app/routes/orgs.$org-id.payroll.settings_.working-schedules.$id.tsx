import type { Route } from "./+types/orgs.$org-id.payroll.settings_.working-schedules.$id";
import { useOrganization } from "~/context/contexts/organization.context";
import { WorkingSchedulesServer } from "~/context/server/working-schedules.server";
import { isNullish } from "@usenullish/nullish-common";
import { Navigate } from "react-router";
import { WorkingScheduleEdit } from "~/components/settings/payroll/working-schedules/edit/working-schedule-edit";
import type { RouteHandle } from "~/kit/router/route-handle";
import { PayrollPath } from "~/navigation";

export const handle: RouteHandle = {
  permission: { write: true },
  breadcrumb: {
    back: ({ organizationId }) =>
      PayrollPath.create({ organizationId }).to({ path: "/settings/working-schedules" }),
    label: ({ i18n }) => i18n.working_schedules.text.edit,
  },
};

export const loader = async (args: Route.LoaderArgs) => {
  return WorkingSchedulesServer.create().getWorkingSchedule(args);
};

const WorkingSchedulePage = ({ loaderData }: Route.ComponentProps) => {
  const { id: organizationId } = useOrganization();
  const { workingSchedule } = loaderData ?? { workingSchedule: undefined };

  if (isNullish(workingSchedule)) {
    return <Navigate to={`/orgs/${organizationId}`} replace />;
  }

  return <WorkingScheduleEdit organizationId={organizationId} workingSchedule={workingSchedule} />;
};

// /orgs/:orgId/payroll/settings/working-schedules/:id
export default WorkingSchedulePage;
