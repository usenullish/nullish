import type { Route } from "./+types/orgs.$org-id.payroll.employees.$id.bank-relations.$bank-relation-id.edit";
import { isNullish } from "@usenullish/nullish-common";
import { Navigate } from "react-router";
import { EmployeeBankRelationEdit } from "~/components/payroll/employees/bank-relations/employee-bank-relation-edit";
import { EmployeeBankRelationsServer } from "~/context/server/employees+bank-relations.server";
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
    label: ({ i18n }) => i18n.bank_relations.text.edit_title,
  },
};

export const loader = async (args: Route.LoaderArgs) => {
  return await EmployeeBankRelationsServer.create().getBankRelation(args);
};

// /orgs/:orgId/payroll/employees/:id/bank-relations/:bankRelationId/edit
const EmployeeBankRelationEditPage = ({ loaderData }: Route.ComponentProps) => {
  const organization = useOrganization();
  const employee = useEmployee();

  const bankRelationsPath = PayrollPath.create({ organizationId: organization.id }).toEmployee({
    employeeId: employee.id,
    path: `/bank-relations`,
  });

  const bankRelation = loaderData?.bankRelation;

  if (isNullish(bankRelation)) {
    return <Navigate to={bankRelationsPath} replace />;
  }

  return (
    <EmployeeBankRelationEdit bankRelation={bankRelation} bankRelationsPath={bankRelationsPath} />
  );
};

export default EmployeeBankRelationEditPage;
