import type { Route } from "./+types/orgs.$org-id.payroll.settings_.wage-types.$id";
import { useOrganization } from "~/context/contexts/organization.context";
import { WageTypesServer } from "~/context/server/wage-types.server";
import { isNullish } from "@usenullish/nullish-common";
import { Navigate } from "react-router";
import { WageTypeEdit } from "~/components/settings/payroll/wage-types/edit/wage-type-edit";
import type { RouteHandle } from "~/kit/router/route-handle";
import { PayrollPath } from "~/navigation";

export const handle: RouteHandle = {
  permission: { write: true },
  breadcrumb: {
    back: ({ organizationId }) =>
      PayrollPath.create({ organizationId }).to({ path: "/settings/wage-types" }),
    label: ({ i18n }) => i18n.wage_types.text.edit,
  },
};

export const loader = async (args: Route.LoaderArgs) => {
  return WageTypesServer.create().getWageType(args);
};

const WageTypePage = ({ loaderData }: Route.ComponentProps) => {
  const { id: organizationId } = useOrganization();
  const { wageType } = loaderData ?? { wageType: undefined };

  if (isNullish(wageType)) {
    return <Navigate to={`/orgs/${organizationId}`} replace />;
  }

  return <WageTypeEdit organizationId={organizationId} wageType={wageType} />;
};

// /orgs/:orgId/payroll/settings/wage-types/:id
export default WageTypePage;
