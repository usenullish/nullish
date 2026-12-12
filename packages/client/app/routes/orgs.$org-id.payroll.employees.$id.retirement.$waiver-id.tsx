import type { Route } from "./+types/orgs.$org-id.payroll.employees.$id.retirement.$waiver-id";
import { loadEmploymentExemptionWaivers } from "~/context/loaders/employment.loader.server";
import { isNullish } from "@usenullish/nullish-common";
import { Navigate } from "react-router";
import { ExemptionWaiverEdit } from "~/components/payroll/employees/retirement/exemption-waiver-edit";
import { useEmployee } from "~/context/contexts/employee.context";
import { useOrganization } from "~/context/contexts/organization.context";
import type { RouteHandle } from "~/kit/router/route-handle";
import { PayrollPath } from "~/navigation";

export const handle: RouteHandle = {
  permission: { write: true },
  breadcrumb: {
    back: ({ organizationId, params }) =>
      PayrollPath.create({ organizationId }).to({
        path: `/employees/${params.id ?? ""}/retirement`,
      }),
    label: ({ i18n }) => i18n.retirement.text.edit,
  },
};

export const loader = async (args: Route.LoaderArgs) => {
  return await loadEmploymentExemptionWaivers(args);
};

// /orgs/:orgId/payroll/employees/:id/retirement/:waiverId
const ExemptionWaiverPage = ({ loaderData, params }: Route.ComponentProps) => {
  const organization = useOrganization();
  const employee = useEmployee();

  const retirementPath = PayrollPath.create({ organizationId: organization.id }).to({
    path: `/employees/${employee.id}/retirement`,
  });

  const { employment, waivers, ages, currentYear } = loaderData;

  const waiver = waivers?.data.find(({ id }) => id === params["waiver-id"]);

  if (isNullish(employment) || isNullish(waiver)) {
    return <Navigate to={retirementPath} replace />;
  }

  return (
    <ExemptionWaiverEdit
      waiver={waiver}
      employment={employment}
      waivers={waivers?.data ?? []}
      ages={ages?.data ?? []}
      currentYear={currentYear}
      redirectTo={{ to: retirementPath }}
    />
  );
};

export default ExemptionWaiverPage;
