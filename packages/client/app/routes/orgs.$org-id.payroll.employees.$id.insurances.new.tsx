import type { Route } from "./+types/orgs.$org-id.payroll.employees.$id.insurances.new";
import { isNullish } from "@usenullish/nullish-common";
import { Navigate } from "react-router";
import { EmploymentsServer } from "~/context/server/employees+employments.server";
import { EmploymentContributionsServer } from "~/context/server/employments+contributions.server";
import { ContributionRateSummariesServer } from "~/context/server/contribution-rate-summaries.server";
import { NewInsurance } from "~/components/payroll/employees/insurances/new-insurance";
import { insuranceKey, insurancesFromRates } from "~/lib/utils/insurances";
import { useEmployee } from "~/context/contexts/employee.context";
import { useOrganization } from "~/context/contexts/organization.context";
import type { RouteHandle } from "~/kit/router/route-handle";
import { PayrollPath } from "~/navigation";

export const handle: RouteHandle = {
  permission: { write: true },
  breadcrumb: {
    back: ({ organizationId, params }) =>
      PayrollPath.create({ organizationId }).to({
        path: `/employees/${params.id ?? ""}/insurances`,
      }),
    label: ({ i18n }) => i18n.insurances.action.add,
  },
};

export const loader = async (args: Route.LoaderArgs) => {
  const [latest, rates] = await Promise.all([
    EmploymentsServer.create().getLatestEmployment(args),
    ContributionRateSummariesServer.create().listAll(args),
  ]);

  const [employment] = latest?.data ?? [];

  if (isNullish(employment)) {
    return { employment, insurances: [] };
  }

  const contributions = await EmploymentContributionsServer.create().listAllByEmploymentId({
    args,
    employmentId: employment.id,
  });

  const taken = (contributions?.data ?? []).map(insuranceKey);

  const insurances = insurancesFromRates(rates?.data ?? []).filter(
    (insurance) => !taken.includes(insuranceKey(insurance)),
  );

  return { employment, insurances };
};

// /orgs/:orgId/payroll/employees/:id/insurances/new
const NewInsurancePage = ({ loaderData }: Route.ComponentProps) => {
  const organization = useOrganization();
  const employee = useEmployee();

  const insurancesPath = PayrollPath.create({ organizationId: organization.id }).to({
    path: `/employees/${employee.id}/insurances`,
  });

  const { employment, insurances } = loaderData;

  if (isNullish(employment)) {
    return <Navigate to={insurancesPath} replace />;
  }

  return (
    <NewInsurance
      employmentId={employment.id}
      insurances={insurances}
      redirectTo={{ to: insurancesPath }}
    />
  );
};

export default NewInsurancePage;
