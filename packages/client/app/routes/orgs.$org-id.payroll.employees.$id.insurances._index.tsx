import type { Route } from "./+types/orgs.$org-id.payroll.employees.$id.insurances._index";
import { isNullish } from "@usenullish/nullish-common";
import { EmploymentsServer } from "~/context/server/employees+employments.server";
import { EmploymentContributionsServer } from "~/context/server/employments+contributions.server";
import { IndividualContributionAmountsServer } from "~/context/server/employments+individual-contribution-amounts.server";
import { ContributionRateSummariesServer } from "~/context/server/contribution-rate-summaries.server";
import { EmployeeTabs } from "~/components/payroll/employees/tabs/employee-tabs";
import { Insurances } from "~/components/payroll/employees/insurances/insurances";
import { contractsOf } from "~/components/payroll/employees/insurances/insurance-contracts";
import type { BreadcrumbHandle } from "~/kit/router/route-handle";
import { PayrollPath } from "~/navigation";

export const handle: BreadcrumbHandle = {
  breadcrumb: {
    back: ({ organizationId }) => PayrollPath.create({ organizationId }).to({ path: "/employees" }),
    label: ({ i18n }) => i18n.employees.text.details,
  },
};

export const loader = async (args: Route.LoaderArgs) => {
  const [latest, rates] = await Promise.all([
    EmploymentsServer.create().getLatestEmployment(args),
    ContributionRateSummariesServer.create().listAll(args),
  ]);

  const [employment] = latest?.data ?? [];

  if (isNullish(employment)) {
    return { employment, rates, contributions: undefined, amounts: undefined };
  }

  // TODO: needs review
  const [contributions, amounts] = await Promise.all([
    EmploymentContributionsServer.create().listAllByEmploymentId({
      args,
      employmentId: employment.id,
    }),
    IndividualContributionAmountsServer.create().listIndividualContributionAmountsByEmploymentId({
      args,
      employmentId: employment.id,
    }),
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
        contracts={contractsOf(loaderData.rates?.data ?? [])}
        contributions={loaderData.contributions?.data ?? []}
        amounts={loaderData.amounts?.data ?? []}
      />
    </>
  );
};

export default InsurancesPage;
