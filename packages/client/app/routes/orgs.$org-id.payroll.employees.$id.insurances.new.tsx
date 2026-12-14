import type { Route } from "./+types/orgs.$org-id.payroll.employees.$id.insurances.new";
import { loadAvailableInsurances } from "~/context/loaders/employment.loader.server";
import { isNullish } from "@usenullish/nullish-common";
import { Navigate, useSearchParams } from "react-router";
import { NewInsurance } from "~/components/payroll/employees/insurances/new-insurance";
import { useEmployee } from "~/context/contexts/employee.context";
import { useOrganization } from "~/context/contexts/organization.context";
import type { RouteHandle } from "~/kit/router/route-handle";
import { PayrollPath } from "~/navigation";
import { INSURANCE_PARAM } from "~/context/form/new-insurance.form";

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
  return await loadAvailableInsurances(args);
};

// /orgs/:orgId/payroll/employees/:id/insurances/new
const NewInsurancePage = ({ loaderData }: Route.ComponentProps) => {
  const organization = useOrganization();
  const employee = useEmployee();
  const [searchParams] = useSearchParams();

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
      preselected={searchParams.get(INSURANCE_PARAM)}
      fallback={insurancesPath}
    />
  );
};

export default NewInsurancePage;
