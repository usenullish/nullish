import type { Route } from "./+types/orgs.$org-id.payroll.employees._index";
import { EmployeeSummariesServer } from "~/context/server/employee-summaries.server";
import { WorkingSchedulesServer } from "~/context/server/working-schedules.server";
import { WorkingScheduleGuard } from "~/components/payroll/employees/guards/working-schedule-guard";
import { EmployeesList } from "~/components/payroll/employees/list/employees-list";

export const loader = async (args: Route.LoaderArgs) => {
  const [employeeSummaries, workingSchedules] = await Promise.all([
    EmployeeSummariesServer.create().listEmployeeSummaries(args),
    WorkingSchedulesServer.create().listAll(args),
  ]);

  return { employeeSummaries, workingSchedules };
};

const PayrollEmployeesPage = ({ loaderData }: Route.ComponentProps) => {
  const employeeSummaries = loaderData.employeeSummaries?.data ?? [];

  return (
    <WorkingScheduleGuard workingSchedules={loaderData.workingSchedules}>
      <EmployeesList employeeSummaries={employeeSummaries} />
    </WorkingScheduleGuard>
  );
};

export default PayrollEmployeesPage;
