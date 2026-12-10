import type { Route } from "./+types/orgs.$org-id.payroll.employees.$id.insurances.new";
import { isNullish } from "@usenullish/nullish-common";
import { Navigate } from "react-router";
import { EmploymentsServer } from "~/context/server/employees+employments.server";
import { EmploymentContributionsServer } from "~/context/server/employments+contributions.server";
import { ContributionRateSummariesServer } from "~/context/server/contribution-rate-summaries.server";
import { NewInsurance } from "~/components/payroll/employees/insurances/new-insurance";
import { contractsOf } from "~/components/payroll/employees/insurances/insurance-contracts";
import { contractKey } from "~/context/form/employment-contributions.form";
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
    return { employment, contracts: [] };
  }

  const contributions = await EmploymentContributionsServer.create().listAllByEmploymentId({
    args,
    employmentId: employment.id,
  });

  const taken = (contributions?.data ?? []).map(contractKey);

  const contracts = contractsOf(rates?.data ?? []).filter(
    (contract) => !taken.includes(contractKey(contract)),
  );

  return { employment, contracts };
};

// /orgs/:orgId/payroll/employees/:id/insurances/new
const NewInsurancePage = ({ loaderData }: Route.ComponentProps) => {
  const organization = useOrganization();
  const employee = useEmployee();

  const insurancesPath = PayrollPath.create({ organizationId: organization.id }).to({
    path: `/employees/${employee.id}/insurances`,
  });

  const { employment, contracts } = loaderData;

  if (isNullish(employment)) {
    return <Navigate to={insurancesPath} replace />;
  }

  return (
    <NewInsurance
      employmentId={employment.id}
      contracts={contracts}
      redirectTo={{ to: insurancesPath }}
    />
  );
};

export default NewInsurancePage;
