import type { Route } from "./+types/orgs.$org-id.payroll.employees.$id.employments._index";
import { loadEmploymentPositions } from "~/context/loaders/employment.loader.server";
import { WorkingSchedulesServer } from "~/context/server/working-schedules.server";
import { EmployeeTabs } from "~/components/payroll/employees/tabs/employee-tabs";
import { Employment } from "~/components/payroll/employees/employments/employment";
import type { BreadcrumbHandle } from "~/kit/router/route-handle";
import { PayrollPath } from "~/navigation";

export const handle: BreadcrumbHandle = {
  breadcrumb: {
    back: ({ organizationId }) => PayrollPath.create({ organizationId }).to({ path: "/employees" }),
    label: ({ i18n }) => i18n.employees.text.details,
  },
};

export const loader = async (args: Route.LoaderArgs) => {
  const [{ employment, positions }, workingSchedules] = await Promise.all([
    loadEmploymentPositions(args),
    WorkingSchedulesServer.create().listAll(args),
  ]);

  return { employment, positions, workingSchedules };
};

// /orgs/:orgId/payroll/employees/:id/employments
const EmploymentsPage = ({ loaderData }: Route.ComponentProps) => {
  return (
    <>
      <EmployeeTabs />

      <Employment
        employment={loaderData.employment}
        positions={loaderData.positions?.data ?? []}
        workingSchedules={loaderData.workingSchedules?.data ?? []}
      />
    </>
  );
};

export default EmploymentsPage;
