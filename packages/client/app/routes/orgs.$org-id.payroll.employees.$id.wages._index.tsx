import type { Route } from "./+types/orgs.$org-id.payroll.employees.$id.wages._index";
import { isNullish } from "@usenullish/nullish-common";
import { EmploymentsServer } from "~/context/server/employees+employments.server";
import { WagesServer } from "~/context/server/employments+wages.server";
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
  const [latest, wageTypes] = await Promise.all([
    EmploymentsServer.create().getLatestEmployment(args),
    WageTypeSummariesServer.create().listAll(args),
  ]);

  const [employment] = latest?.data ?? [];

  const wages = isNullish(employment)
    ? undefined
    : await WagesServer.create().listWagesByEmploymentId({
        args,
        employmentId: employment.id,
      });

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
