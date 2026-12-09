import type { Route } from "./+types/orgs.$org-id.payroll.employees.$id.employments._index";
import { EmploymentsServer } from "~/context/server/employees+employments.server";
import { EmployeeTabs } from "~/components/payroll/employees/tabs/employee-tabs";
import { Employments } from "~/components/payroll/employees/employments/employments";
import type { BreadcrumbHandle } from "~/kit/router/route-handle";
import { PayrollPath } from "~/navigation";

export const handle: BreadcrumbHandle = {
  breadcrumb: {
    back: ({ organizationId }) => PayrollPath.create({ organizationId }).to({ path: "/employees" }),
    label: ({ i18n }) => i18n.employees.text.details,
  },
};

export const loader = async (args: Route.LoaderArgs) => {
  return await EmploymentsServer.create().listEmploymentsByEmployeeId(args);
};

// /orgs/:orgId/payroll/employees/:id/employments
const EmploymentsPage = ({ loaderData }: Route.ComponentProps) => {
  return (
    <>
      <EmployeeTabs />

      <Employments employments={loaderData?.data ?? []} />
    </>
  );
};

export default EmploymentsPage;
