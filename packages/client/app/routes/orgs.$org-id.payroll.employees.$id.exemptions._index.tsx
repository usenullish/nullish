import type { Route } from "./+types/orgs.$org-id.payroll.employees.$id.exemptions._index";
import { loadEmploymentExemptionWaivers } from "~/context/loaders/employment.loader.server";
import { EmployeeTabs } from "~/components/payroll/employees/tabs/employee-tabs";
import { Exemptions } from "~/components/payroll/employees/exemptions/exemptions";
import type { BreadcrumbHandle } from "~/kit/router/route-handle";
import { PayrollPath } from "~/navigation";

export const handle: BreadcrumbHandle = {
  breadcrumb: {
    back: ({ organizationId }) => PayrollPath.create({ organizationId }).to({ path: "/employees" }),
    label: ({ i18n }) => i18n.employees.text.details,
  },
};

export const loader = async (args: Route.LoaderArgs) => {
  return await loadEmploymentExemptionWaivers(args);
};

// /orgs/:orgId/payroll/employees/:id/exemptions
const ExemptionsPage = ({ loaderData }: Route.ComponentProps) => {
  return (
    <>
      <EmployeeTabs />

      <Exemptions
        key={loaderData.employment?.id}
        employment={loaderData.employment}
        waivers={loaderData.waivers?.data ?? []}
      />
    </>
  );
};

export default ExemptionsPage;
