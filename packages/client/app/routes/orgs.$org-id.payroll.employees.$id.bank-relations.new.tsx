import { NewEmployeeBankRelation } from "~/components/payroll/employees/bank-relations/new-employee-bank-relation";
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
        path: `/bank-relations`,
      }),
    label: ({ i18n }) => i18n.employee_bank_relations.action.add,
  },
};

// /orgs/:orgId/payroll/employees/:id/bank-relations/new
const NewEmployeeBankRelationPage = () => {
  const { id: organizationId } = useOrganization();
  const { id: employeeId } = useEmployee();

  return <NewEmployeeBankRelation organizationId={organizationId} employeeId={employeeId} />;
};

export default NewEmployeeBankRelationPage;
