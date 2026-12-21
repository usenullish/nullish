import type { Route } from "./+types/orgs.$org-id.payroll.employees.$id.insurances.pension.new";
import { loadLatestEmployment } from "~/context/loaders/employment.loader.server";
import { isNullish } from "@usenullish/nullish-common";
import { Navigate } from "react-router";
import { NewIndividualContributionAmount } from "~/components/payroll/employees/insurances/new-individual-contribution-amount";
import { useEmployee } from "~/context/contexts/employee.context";
import { useOrganization } from "~/context/contexts/organization.context";
import type { RouteHandle } from "~/kit/router/route-handle";
import { PayrollPath } from "~/navigation";

export const handle: RouteHandle = {
  permission: { write: true },
  breadcrumb: {
    back: ({ organizationId, params }) =>
      PayrollPath.create({ organizationId }).toEmployee({
        employeeId: params.id ?? "",
        path: "/insurances",
      }),
    label: ({ i18n }) => i18n.insurances.action.add_amount,
  },
};

export const loader = async (args: Route.LoaderArgs) => {
  return { employment: await loadLatestEmployment(args) };
};

// /orgs/:orgId/payroll/employees/:id/insurances/pension/new
const NewIndividualContributionAmountPage = ({ loaderData }: Route.ComponentProps) => {
  const organization = useOrganization();
  const employee = useEmployee();

  const insurancesPath = PayrollPath.create({ organizationId: organization.id }).toEmployee({
    employeeId: employee.id,
    path: "/insurances",
  });

  const { employment } = loaderData;

  if (isNullish(employment)) {
    return <Navigate to={insurancesPath} replace />;
  }

  return <NewIndividualContributionAmount employmentId={employment.id} fallback={insurancesPath} />;
};

export default NewIndividualContributionAmountPage;
