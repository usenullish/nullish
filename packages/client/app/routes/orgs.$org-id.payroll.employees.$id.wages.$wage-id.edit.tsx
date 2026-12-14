import type { Route } from "./+types/orgs.$org-id.payroll.employees.$id.wages.$wage-id.edit";
import { isNullish } from "@usenullish/nullish-common";
import { Navigate } from "react-router";
import { WageEdit } from "~/components/payroll/employees/wages/wage-edit";
import { WagesServer } from "~/context/server/employments+wages.server";
import { WageTypeSummariesServer } from "~/context/server/wage-type-summaries.server";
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
    label: ({ i18n }) => i18n.wages.text.edit_title,
  },
};

export const loader = async (args: Route.LoaderArgs) => {
  const [wage, wageTypes] = await Promise.all([
    WagesServer.create().getWage(args),
    WageTypeSummariesServer.create().listAll(args),
  ]);

  return { wage, wageTypes };
};

// /orgs/:orgId/payroll/employees/:id/wages/:wageId/edit
const WageEditPage = ({ loaderData }: Route.ComponentProps) => {
  const organization = useOrganization();
  const employee = useEmployee();

  const wagesPath = PayrollPath.create({ organizationId: organization.id }).toEmployee({
    employeeId: employee.id,
    path: `/wages`,
  });

  const wage = loaderData.wage?.wage;

  if (isNullish(wage)) {
    return <Navigate to={wagesPath} replace />;
  }

  return (
    <WageEdit wage={wage} wagesPath={wagesPath} wageTypes={loaderData.wageTypes?.data ?? []} />
  );
};

export default WageEditPage;
