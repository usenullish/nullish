import type { Route } from "./+types/orgs.$org-id_.payroll.employees.$id.setup.employment";
import { Navigate } from "react-router";
import { isNullish } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { NewEmployment } from "~/components/payroll/employees/employments/new-employment";
import {
  EmployeeWizardStep,
  employeesPath,
  employeeWizardPath,
} from "~/components/payroll/employees/wizard/employee-wizard-step";
import { EmployeesServer } from "~/context/server/employees.server";
import { EmployeeBankRelationsServer } from "~/context/server/employees+bank-relations.server";
import { WorkingSchedulesServer } from "~/context/server/working-schedules.server";
import { useOrganizations } from "~/context/contexts/organizations.context";
import { NonNullishOrganizationContext } from "~/context/contexts/organization.context";
import { useCanWrite } from "~/context/hooks/memberships.hooks";
import { useI18n } from "~/kit/i18n/i18n.context";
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
      <EmployeeEmploymentStep
        organizationId={organization.id}
        employee={employee}
        bankAdded={(loaderData.bankRelations?.data.length ?? 0) > 0}
        workingSchedules={loaderData.workingSchedules?.data ?? []}
      />
    </NonNullishOrganizationContext.Provider>
  );
};

const EmployeeEmploymentStep = ({
  organizationId,
  employee,
  bankAdded,
  workingSchedules,
}: {
  organizationId: Api["Organizations"]["Client"]["Organization"]["id"];
  employee: NonNullable<Api["Employees"]["Client"]["GetEmployeeResponse"]["employee"]>;
  bankAdded: boolean;
  workingSchedules: Api["WorkingSchedules"]["Client"]["WorkingSchedule"][];
}) => {
  const { i18n } = useI18n();
  const canWrite = useCanWrite({ organizationId });

  if (!canWrite) {
    return <Navigate to={employeesPath({ organizationId })} replace />;
  }

  const ready = {
    to: employeeWizardPath({ organizationId, employeeId: employee.id, step: "ready" }),
  };

  return (
    <EmployeeWizardStep
      organizationId={organizationId}
      current="employment"
      done={bankAdded ? i18n.employees.wizard_done.bank : undefined}
      next={i18n.employees.wizard_next.employment}
      skipTo={ready}
    >
      <NewEmployment
        organizationId={organizationId}
        employeeId={employee.id}
        workingSchedules={workingSchedules}
        redirectTo={ready}
        withTitle={false}
      />
    </EmployeeWizardStep>
  );
};

export default EmployeeEmploymentStepPage;
