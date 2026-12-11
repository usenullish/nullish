import type { Route } from "./+types/orgs.$org-id.payroll.employees.$id.retirement.new";
import { loadEmploymentExemptionWaivers } from "~/context/loaders/employment.loader.server";
import { isNullish } from "@usenullish/nullish-common";
import { Navigate } from "react-router";
import { NewExemptionWaiver } from "~/components/payroll/employees/retirement/new-exemption-waiver";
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
    label: ({ i18n }) => i18n.retirement.action.add,
  },
};

export const loader = async (args: Route.LoaderArgs) => {
  return await loadEmploymentExemptionWaivers(args);
};

// /orgs/:orgId/payroll/employees/:id/retirement/new
const NewExemptionWaiverPage = ({ loaderData }: Route.ComponentProps) => {
  const organization = useOrganization();
  const employee = useEmployee();

  const retirementPath = PayrollPath.create({ organizationId: organization.id }).to({
    path: `/employees/${employee.id}/retirement`,
  });

  const { employment, waivers, settings, currentYear } = loaderData;

  if (isNullish(employment)) {
    return <Navigate to={retirementPath} replace />;
  }

  return (
    <NewExemptionWaiver
      employment={employment}
      waivers={waivers?.data ?? []}
      settings={settings?.data ?? []}
      currentYear={currentYear}
      redirectTo={{ to: retirementPath }}
    />
  );
};

export default NewExemptionWaiverPage;
