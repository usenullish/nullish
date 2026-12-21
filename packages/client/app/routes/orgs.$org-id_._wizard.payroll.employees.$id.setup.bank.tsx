import type { Route } from "./+types/orgs.$org-id_._wizard.payroll.employees.$id.setup.bank";
import { Navigate } from "react-router";
import { isNullish } from "@usenullish/nullish-common";
import { EmployeeWizardBank } from "~/components/payroll/employees/wizard/employee-wizard-bank";
import { employeesPath } from "~/components/payroll/employees/wizard/employee-wizard-step";
import { EmployeesServer } from "~/context/server/employees.server";
import { useOrganizations } from "~/context/contexts/organizations.context";
import { NonNullishOrganizationContext } from "~/context/contexts/organization.context";
import { UnscopedPath } from "~/navigation";

export const loader = async (args: Route.LoaderArgs) => {
  return await EmployeesServer.create().getEmployee(args);
};

// /orgs/:orgId/payroll/employees/:id/setup/bank
const EmployeeBankStepPage = ({ loaderData, params }: Route.ComponentProps) => {
  const organizations = useOrganizations();
  const organization = organizations?.find(({ id }) => id === params["org-id"]);

  if (isNullish(organization)) {
    return <Navigate to={UnscopedPath.create().toOrganizations()} replace />;
  }

  const employee = loaderData?.employee;

  if (isNullish(employee)) {
    return <Navigate to={employeesPath({ organizationId: organization.id })} replace />;
  }

  return (
    <NonNullishOrganizationContext.Provider value={organization}>
      <EmployeeWizardBank organizationId={organization.id} employee={employee} />
    </NonNullishOrganizationContext.Provider>
  );
};

export default EmployeeBankStepPage;
