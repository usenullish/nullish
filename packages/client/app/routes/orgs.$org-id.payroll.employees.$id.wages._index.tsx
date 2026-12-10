import type { Route } from "./+types/orgs.$org-id.payroll.employees.$id.wages._index";
import { loadEmploymentWages } from "~/context/loaders/employment.loader.server";
import { WageTypeSummariesServer } from "~/context/server/wage-type-summaries.server";
import { EmployeeTabs } from "~/components/payroll/employees/tabs/employee-tabs";
import { Wages } from "~/components/payroll/employees/wages/wages";
import type { BreadcrumbHandle } from "~/kit/router/route-handle";
import { PayrollPath } from "~/navigation";

export const handle: BreadcrumbHandle = {
  breadcrumb: {
    back: ({ organizationId }) => PayrollPath.create({ organizationId }).to({ path: "/employees" }),
    label: ({ i18n }) => i18n.employees.text.details,
  },
};

export const loader = async (args: Route.LoaderArgs) => {
  const [{ employment, wages }, wageTypes] = await Promise.all([
    loadEmploymentWages(args),
    WageTypeSummariesServer.create().listAll(args),
  ]);

  return { employment, wages, wageTypes };
};

// /orgs/:orgId/payroll/employees/:id/wages
const WagesPage = ({ loaderData }: Route.ComponentProps) => {
  return (
    <>
      <EmployeeTabs />

      <Wages
        employment={loaderData.employment}
        wages={loaderData.wages?.data ?? []}
        wageTypes={loaderData.wageTypes?.data ?? []}
      />
    </>
  );
};

export default WagesPage;
