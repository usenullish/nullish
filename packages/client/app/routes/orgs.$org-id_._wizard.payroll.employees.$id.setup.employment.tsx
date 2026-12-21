import type { Route } from "./+types/orgs.$org-id_._wizard.payroll.employees.$id.setup.employment";
import { Navigate } from "react-router";
import { isNullish } from "@usenullish/nullish-common";
import { EmployeeWizardEmployment } from "~/components/payroll/employees/wizard/employee-wizard-employment";
import { employeesPath } from "~/components/payroll/employees/wizard/employee-wizard-step";
import { EmployeesServer } from "~/context/server/employees.server";
import { EmployeeBankRelationsServer } from "~/context/server/employees+bank-relations.server";
import { WorkingSchedulesServer } from "~/context/server/working-schedules.server";
import { useOrganizations } from "~/context/contexts/organizations.context";
import { NonNullishOrganizationContext } from "~/context/contexts/organization.context";
import { UnscopedPath } from "~/navigation";

export const loader = async (args: Route.LoaderArgs) => {
  const [employee, bankRelations, workingSchedules] = await Promise.all([
    EmployeesServer.create().getEmployee(args),
    EmployeeBankRelationsServer.create().listBankRelationsByEmployeeId(args),
    WorkingSchedulesServer.create().listAll(args),
  ]);

  return { employee, bankRelations, workingSchedules };
};

// /orgs/:orgId/payroll/employees/:id/setup/employment
const EmployeeEmploymentStepPage = ({ loaderData, params }: Route.ComponentProps) => {
  const organizations = useOrganizations();
  const organization = organizations?.find(({ id }) => id === params["org-id"]);

  if (isNullish(organization)) {
    return <Navigate to={UnscopedPath.create().toOrganizations()} replace />;
  }

  const employee = loaderData.employee?.employee;

  if (isNullish(employee)) {
    return <Navigate to={employeesPath({ organizationId: organization.id })} replace />;
  }

  return (
    <NonNullishOrganizationContext.Provider value={organization}>
      <EmployeeWizardEmployment
        organizationId={organization.id}
        employee={employee}
        bankAdded={(loaderData.bankRelations?.data.length ?? 0) > 0}
        workingSchedules={loaderData.workingSchedules?.data ?? []}
      />
    </NonNullishOrganizationContext.Provider>
  );
};

export default EmployeeEmploymentStepPage;
