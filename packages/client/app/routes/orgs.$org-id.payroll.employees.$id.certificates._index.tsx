import type { Route } from "./+types/orgs.$org-id.payroll.employees.$id.certificates._index";
import { EmployeeSalaryCertificatesServer } from "~/context/server/employees+salary-certificates.server";
import { EmployeeTabs } from "~/components/payroll/employees/tabs/employee-tabs";
import { SalaryCertificatesTable } from "~/components/payroll/employees/certificates/salary-certificates-table";
import type { BreadcrumbHandle } from "~/kit/router/route-handle";
import { PayrollPath } from "~/navigation";

export const handle: BreadcrumbHandle = {
  breadcrumb: {
    back: ({ organizationId }) => PayrollPath.create({ organizationId }).to({ path: "/employees" }),
    label: ({ i18n }) => i18n.employees.text.details,
  },
};

export const loader = async (args: Route.LoaderArgs) => {
  return await EmployeeSalaryCertificatesServer.create().listSalaryCertificateSummariesByEmployeeId(
    args,
  );
};

// /orgs/:orgId/payroll/employees/:id/certificates
const EmployeeSalaryCertificatesPage = ({ loaderData }: Route.ComponentProps) => {
  return (
    <>
      <EmployeeTabs />

      <SalaryCertificatesTable certificateSummaries={loaderData?.data ?? []} />
    </>
  );
};

export default EmployeeSalaryCertificatesPage;
