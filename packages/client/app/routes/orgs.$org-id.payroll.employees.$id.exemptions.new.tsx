import type { Route } from "./+types/orgs.$org-id.payroll.employees.$id.exemptions.new";
import { loadEmploymentExemptionWaivers } from "~/context/loaders/employment.loader.server";
import { isNullish } from "@usenullish/nullish-common";
import { Navigate } from "react-router";
import { NewExemptionWaiver } from "~/components/payroll/employees/exemptions/new-exemption-waiver";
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
        path: "/exemptions",
      }),
    label: ({ i18n }) => i18n.exemptions.action.add,
  },
};

export const loader = async (args: Route.LoaderArgs) => {
  return await loadEmploymentExemptionWaivers(args);
};

// /orgs/:orgId/payroll/employees/:id/exemptions/new
const NewExemptionWaiverPage = ({ loaderData }: Route.ComponentProps) => {
  const organization = useOrganization();
  const employee = useEmployee();

  const exemptionsPath = PayrollPath.create({ organizationId: organization.id }).toEmployee({
    employeeId: employee.id,
    path: "/exemptions",
  });

  const { employment, waivers, ages, currentYear } = loaderData;

  if (isNullish(employment)) {
    return <Navigate to={exemptionsPath} replace />;
  }

  return (
    <NewExemptionWaiver
      employment={employment}
      waivers={waivers?.data ?? []}
      employeeAge={ages?.employeeAge}
      currentYear={currentYear}
      redirectTo={{ to: exemptionsPath }}
    />
  );
};

export default NewExemptionWaiverPage;
