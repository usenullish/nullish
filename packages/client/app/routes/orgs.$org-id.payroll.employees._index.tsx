import type { Route } from "./+types/orgs.$org-id.payroll.employees._index";
import { EmployeeSummariesServer } from "~/context/server/employee-summaries.server";
import { WorkingSchedulesServer } from "~/context/server/working-schedules.server";
import { OrganizationContactsServer } from "~/context/server/organization-contacts.server";
import { WorkingScheduleGuard } from "~/components/payroll/employees/guards/working-schedule-guard";
import { EmployeesList } from "~/components/payroll/employees/list/employees-list";

export const loader = async (args: Route.LoaderArgs) => {
  const [employeeSummaries, workingSchedules, contacts] = await Promise.all([
    EmployeeSummariesServer.create().listEmployeeSummaries(args),
    WorkingSchedulesServer.create().listAll(args),
    OrganizationContactsServer.create().listAllOrganizationContacts(args),
  ]);

  return { employeeSummaries, workingSchedules, contacts };
};

const PayrollEmployeesPage = ({ loaderData }: Route.ComponentProps) => {
  const employeeSummaries = loaderData.employeeSummaries?.data ?? [];
  const contacts = loaderData.contacts?.data ?? [];

  return (
    <WorkingScheduleGuard workingSchedules={loaderData.workingSchedules}>
      <EmployeesList
        employeeSummaries={employeeSummaries}
        total={loaderData.employeeSummaries?.pagination?.total}
        contacts={contacts}
      />
    </WorkingScheduleGuard>
  );
};

export default PayrollEmployeesPage;
