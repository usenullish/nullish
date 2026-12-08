import { useOrganization } from "~/context/contexts/organization.context";
import { NewWageType } from "~/components/settings/payroll/wage-types/new/new-wage-type";
import type { RouteHandle } from "~/kit/router/route-handle";
import { PayrollPath } from "~/navigation";

export const handle: RouteHandle = {
  permission: { write: true },
  breadcrumb: {
    back: ({ organizationId }) =>
      PayrollPath.create({ organizationId }).to({ path: "/settings/wage-types" }),
    label: ({ i18n }) => i18n.wage_types.action.create,
  },
};

const NewWageTypePage = () => {
  const { id: organizationId } = useOrganization();

  return <NewWageType organizationId={organizationId} />;
};

// /orgs/:orgId/payroll/settings/wage-types/new
export default NewWageTypePage;
