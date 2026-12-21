import type { Route } from "./+types/orgs.$org-id_._wizard.payroll.employees.$id.setup.bank";
import { Navigate } from "react-router";
import { isNullish } from "@usenullish/nullish-common";
import { EmployeeWizardBank } from "~/components/payroll/employees/wizard/employee-wizard-bank";
import { employeesPath } from "~/components/payroll/employees/wizard/employee-wizard-step";
import { EmployeesServer } from "~/context/server/employees.server";
import { useOrganization } from "~/context/contexts/organization.context";

export const loader = async (args: Route.LoaderArgs) => {
  return await EmployeesServer.create().getEmployee(args);
};

// /orgs/:orgId/payroll/employees/:id/setup/bank
const EmployeeBankStepPage = ({ loaderData }: Route.ComponentProps) => {
  const organization = useOrganization();

  const employee = loaderData?.employee;

  if (isNullish(employee)) {
    return <Navigate to={employeesPath({ organizationId: organization.id })} replace />;
  }

  return <EmployeeWizardBank organizationId={organization.id} employee={employee} />;
};

export default EmployeeBankStepPage;
