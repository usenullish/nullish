import type { Route } from "./+types/orgs.$org-id_._wizard.payroll.employees.$id.setup.employment";
import { Navigate } from "react-router";
import { isNullish } from "@usenullish/nullish-common";
import { EmployeeWizardEmployment } from "~/components/payroll/employees/wizard/employee-wizard-employment";
import { employeesPath } from "~/components/payroll/employees/wizard/employee-wizard-step";
import { EmployeesServer } from "~/context/server/employees.server";
import { EmployeeBankRelationsServer } from "~/context/server/employees+bank-relations.server";
import { WorkingSchedulesServer } from "~/context/server/working-schedules.server";
import { useOrganization } from "~/context/contexts/organization.context";

export const loader = async (args: Route.LoaderArgs) => {
  const [employee, bankRelations, workingSchedules] = await Promise.all([
    EmployeesServer.create().getEmployee(args),
    EmployeeBankRelationsServer.create().listBankRelationsByEmployeeId(args),
    WorkingSchedulesServer.create().listAll(args),
  ]);

  return { employee, bankRelations, workingSchedules };
};

// /orgs/:orgId/payroll/employees/:id/setup/employment
const EmployeeEmploymentStepPage = ({ loaderData }: Route.ComponentProps) => {
  const organization = useOrganization();

  const employee = loaderData.employee?.employee;

  if (isNullish(employee)) {
    return <Navigate to={employeesPath({ organizationId: organization.id })} replace />;
  }

  return (
    <EmployeeWizardEmployment
      organizationId={organization.id}
      employee={employee}
      bankAdded={(loaderData.bankRelations?.data.length ?? 0) > 0}
      workingSchedules={loaderData.workingSchedules?.data ?? []}
    />
  );
};

export default EmployeeEmploymentStepPage;
