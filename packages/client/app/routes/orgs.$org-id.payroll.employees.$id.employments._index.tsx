import type { Route } from "./+types/orgs.$org-id.payroll.employees.$id.employments._index";
import { isNullish } from "@usenullish/nullish-common";
import { EmploymentsServer } from "~/context/server/employees+employments.server";
import { PositionsServer } from "~/context/server/employments+positions.server";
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
  const [latest, workingSchedules] = await Promise.all([
    EmploymentsServer.create().getLatestEmployment(args),
    WorkingSchedulesServer.create().listAll(args),
  ]);

  const [employment] = latest?.data ?? [];

  const positions = isNullish(employment)
    ? undefined
    : await PositionsServer.create().listPositionsByEmploymentId({
        args,
        employmentId: employment.id,
      });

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
