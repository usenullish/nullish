import type { Route } from "./+types/orgs.$org-id.payroll.employees.$id.insurances._index";
import { loadEmploymentInsurances } from "~/context/loaders/employment.loader.server";
import { ContributionRateSummariesServer } from "~/context/server/contribution-rate-summaries.server";
import { EmployeeTabs } from "~/components/payroll/employees/tabs/employee-tabs";
import { Insurances } from "~/components/payroll/employees/insurances/insurances";
import { insurancesFromRates } from "~/lib/utils/insurances";
import type { BreadcrumbHandle } from "~/kit/router/route-handle";
import { PayrollPath } from "~/navigation";

export const handle: BreadcrumbHandle = {
  breadcrumb: {
    back: ({ organizationId }) => PayrollPath.create({ organizationId }).to({ path: "/employees" }),
    label: ({ i18n }) => i18n.employees.text.details,
  },
};

export const loader = async (args: Route.LoaderArgs) => {
  const [{ employment, contributions, amounts }, rates] = await Promise.all([
    loadEmploymentInsurances(args),
    ContributionRateSummariesServer.create().listAll(args),
  ]);

  return { employment, rates, contributions, amounts };
};

// /orgs/:orgId/payroll/employees/:id/insurances
const InsurancesPage = ({ loaderData }: Route.ComponentProps) => {
  return (
    <>
      <EmployeeTabs />

      <Insurances
        key={loaderData.employment?.id}
        employment={loaderData.employment}
        insurances={insurancesFromRates(loaderData.rates?.data ?? [])}
        contributions={loaderData.contributions?.data ?? []}
        amounts={loaderData.amounts?.data ?? []}
      />
    </>
  );
};

export default InsurancesPage;
