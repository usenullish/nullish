import type { Route } from "./+types/orgs.$org-id.payroll.employees.$id.exemptions.$waiver-id";
import { loadEmploymentExemptionWaivers } from "~/context/loaders/employment.loader.server";
import { isNullish } from "@usenullish/nullish-common";
import { Navigate } from "react-router";
import { ExemptionWaiverEdit } from "~/components/payroll/employees/exemptions/exemption-waiver-edit";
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
        path: `/exemptions`,
      }),
    label: ({ i18n }) => i18n.exemptions.text.edit,
  },
};

export const loader = async (args: Route.LoaderArgs) => {
  return await loadEmploymentExemptionWaivers(args);
};

// /orgs/:orgId/payroll/employees/:id/exemptions/:waiverId
const ExemptionWaiverPage = ({ loaderData, params }: Route.ComponentProps) => {
  const organization = useOrganization();
  const employee = useEmployee();

  const exemptionsPath = PayrollPath.create({ organizationId: organization.id }).toEmployee({
    employeeId: employee.id,
    path: `/exemptions`,
  });

  const { employment, waivers, ages, currentYear } = loaderData;

  const waiver = waivers?.data.find(({ id }) => id === params["waiver-id"]);

  if (isNullish(employment) || isNullish(waiver)) {
    return <Navigate to={exemptionsPath} replace />;
  }

  return (
    <ExemptionWaiverEdit
      waiver={waiver}
      employment={employment}
      waivers={waivers?.data ?? []}
      employeeAge={ages?.employeeAge}
      currentYear={currentYear}
      redirectTo={{ to: exemptionsPath }}
    />
  );
};

export default ExemptionWaiverPage;
