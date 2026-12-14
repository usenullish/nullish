import type { Route } from "./+types/orgs.$org-id.payroll.employees.$id.wages.new";
import { loadLatestEmployment } from "~/context/loaders/employment.loader.server";
import { isNullish } from "@usenullish/nullish-common";
import { Navigate } from "react-router";
import { WageTypeSummariesServer } from "~/context/server/wage-type-summaries.server";
import { NewWage } from "~/components/payroll/employees/wages/new-wage";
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
        path: `/wages`,
      }),
    label: ({ i18n }) => i18n.wages.action.add,
  },
};

export const loader = async (args: Route.LoaderArgs) => {
  const [employment, wageTypes] = await Promise.all([
    loadLatestEmployment(args),
    WageTypeSummariesServer.create().listAll(args),
  ]);

  return { employment, wageTypes };
};

// /orgs/:orgId/payroll/employees/:id/wages/new
const NewWagePage = ({ loaderData }: Route.ComponentProps) => {
  const organization = useOrganization();
  const employee = useEmployee();

  const wagesPath = PayrollPath.create({ organizationId: organization.id }).toEmployee({
    employeeId: employee.id,
    path: `/wages`,
  });

  const { employment } = loaderData;

  if (isNullish(employment)) {
    return <Navigate to={wagesPath} replace />;
  }

  return (
    <NewWage
      employmentId={employment.id}
      wageTypes={loaderData.wageTypes?.data ?? []}
      redirectTo={{ to: wagesPath }}
    />
  );
};

export default NewWagePage;
