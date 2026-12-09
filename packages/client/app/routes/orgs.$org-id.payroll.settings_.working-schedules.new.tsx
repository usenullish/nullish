import { useOrganization } from "~/context/contexts/organization.context";
import { NewWorkingSchedule } from "~/components/settings/payroll/working-schedules/new/new-working-schedule";
import type { RouteHandle } from "~/kit/router/route-handle";
import { PayrollPath } from "~/navigation";

export const handle: RouteHandle = {
  permission: { write: true },
  breadcrumb: {
    back: ({ organizationId }) =>
      PayrollPath.create({ organizationId }).to({ path: "/settings/working-schedules" }),
    label: ({ i18n }) => i18n.working_schedules.action.create,
  },
};

const NewWorkingSchedulePage = () => {
  const { id: organizationId } = useOrganization();

  return <NewWorkingSchedule organizationId={organizationId} />;
};

// /orgs/:orgId/payroll/settings/working-schedules/new
export default NewWorkingSchedulePage;
