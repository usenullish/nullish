import type { Route } from "./+types/orgs.$org-id.payroll.employees.$id.insurances.new";
import { loadAvailableInsurances } from "~/context/loaders/employment.loader.server";
import { isNullish } from "@usenullish/nullish-common";
import { Navigate } from "react-router";
import { NewInsurance } from "~/components/payroll/employees/insurances/new-insurance";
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
    label: ({ i18n }) => i18n.insurances.action.add,
  },
};

export const loader = async (args: Route.LoaderArgs) => {
  return await loadAvailableInsurances(args);
};

// /orgs/:orgId/payroll/employees/:id/insurances/new
const NewInsurancePage = ({ loaderData }: Route.ComponentProps) => {
  const organization = useOrganization();
  const employee = useEmployee();

  const insurancesPath = PayrollPath.create({ organizationId: organization.id }).toEmployee({
    employeeId: employee.id,
    path: "/insurances",
  });

  const { employment, rates, contributions } = loaderData;

  if (isNullish(employment)) {
    return <Navigate to={insurancesPath} replace />;
  }

  return (
    <NewInsurance
      employmentId={employment.id}
      rates={rates?.data ?? []}
      contributions={contributions?.data ?? []}
      fallback={insurancesPath}
    />
  );
};

export default NewInsurancePage;
