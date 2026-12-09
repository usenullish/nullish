import { NewEmployment } from "~/components/payroll/employees/employments/new-employment";
import { useEmployee } from "~/context/contexts/employee.context";
import { useOrganization } from "~/context/contexts/organization.context";
import type { RouteHandle } from "~/kit/router/route-handle";
import { PayrollPath } from "~/navigation";

export const handle: RouteHandle = {
  permission: { write: true },
  breadcrumb: {
    back: ({ organizationId, params }) =>
      PayrollPath.create({ organizationId }).to({
        path: `/employees/${params.id ?? ""}/employments`,
      }),
    label: ({ i18n }) => i18n.employments.action.add,
  },
};

// /orgs/:orgId/payroll/employees/:id/employments/new
const NewEmploymentPage = () => {
  const { id: organizationId } = useOrganization();
  const { id: employeeId } = useEmployee();

  return <NewEmployment organizationId={organizationId} employeeId={employeeId} />;
};

export default NewEmploymentPage;
