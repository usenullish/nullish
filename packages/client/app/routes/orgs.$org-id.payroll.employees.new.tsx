import { useOrganization } from "~/context/contexts/organization.context";
import { NewEmployee } from "~/components/payroll/employees/new/new-employee";
import type { RouteHandle } from "~/kit/router/route-handle";
import { PayrollPath } from "~/navigation";

export const handle: RouteHandle = {
  permission: { write: true },
  breadcrumb: {
    back: ({ organizationId }) => PayrollPath.create({ organizationId }).to({ path: "/employees" }),
    label: ({ i18n }) => i18n.employees.action.create,
  },
};

const NewEmployeePage = () => {
  const { id: organizationId } = useOrganization();

  return <NewEmployee organizationId={organizationId} />;
};

// /orgs/:orgId/payroll/employees/new
export default NewEmployeePage;
