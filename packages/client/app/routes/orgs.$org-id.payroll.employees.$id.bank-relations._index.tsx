import type { Route } from "./+types/orgs.$org-id.payroll.employees.$id.bank-relations._index";
import { EmployeeBankRelationsServer } from "~/context/server/employees+bank-relations.server";
import { EmployeeTabs } from "~/components/payroll/employees/tabs/employee-tabs";
import { EmployeeBankRelations } from "~/components/payroll/employees/bank-relations/employee-bank-relations";
import type { BreadcrumbHandle } from "~/kit/router/route-handle";
import { PayrollPath } from "~/navigation";

export const handle: BreadcrumbHandle = {
  breadcrumb: {
    back: ({ organizationId }) => PayrollPath.create({ organizationId }).to({ path: "/employees" }),
    label: ({ i18n }) => i18n.employees.text.details,
  },
};

export const loader = async (args: Route.LoaderArgs) => {
  return await EmployeeBankRelationsServer.create().listBankRelationsByEmployeeId(args);
};

// /orgs/:orgId/payroll/employees/:id/bank-relations
const EmployeeBankRelationsPage = ({ loaderData }: Route.ComponentProps) => {
  return (
    <>
      <EmployeeTabs />

      <EmployeeBankRelations bankRelations={loaderData?.data ?? []} />
    </>
  );
};

export default EmployeeBankRelationsPage;
