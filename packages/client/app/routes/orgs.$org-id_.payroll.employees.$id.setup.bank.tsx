import type { Route } from "./+types/orgs.$org-id_.payroll.employees.$id.setup.bank";
import { Navigate } from "react-router";
import { isNullish } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { NewEmployeeBankRelation } from "~/components/payroll/employees/bank-relations/new-employee-bank-relation";
import {
  EmployeeWizardStep,
  employeeWizardPath,
  employeesPath,
} from "~/components/payroll/employees/wizard/employee-wizard-step";
import { EmployeesServer } from "~/context/server/employees.server";
import { useI18n } from "~/kit/i18n/i18n.context";
import { replacePlaceholders } from "~/kit/i18n/i18n.utils";
import { useOrganizations } from "~/context/contexts/organizations.context";
import { NonNullishOrganizationContext } from "~/context/contexts/organization.context";
import { useCanWrite } from "~/context/hooks/memberships.hooks";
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
      <EmployeeBankStep organizationId={organization.id} employee={employee} />
    </NonNullishOrganizationContext.Provider>
  );
};

const EmployeeBankStep = ({
  organizationId,
  employee: { id: employeeId, firstName },
}: {
  organizationId: Api["Organizations"]["Client"]["Organization"]["id"];
  employee: NonNullable<Api["Employees"]["Client"]["GetEmployeeResponse"]["employee"]>;
}) => {
  const { i18n } = useI18n();
  const canWrite = useCanWrite({ organizationId });

  if (!canWrite) {
    return <Navigate to={employeesPath({ organizationId })} replace />;
  }

  const next = employeeWizardPath({
    organizationId,
    employeeId,
    step: "employment",
  });

  return (
    <EmployeeWizardStep
      organizationId={organizationId}
      current="bank"
      done={replacePlaceholders(i18n.employees.wizard_done.employee, {
        "{name}": firstName,
      })}
      next={i18n.employees.wizard_next.bank}
      skipTo={{ to: next }}
    >
      <NewEmployeeBankRelation
        organizationId={organizationId}
        employeeId={employeeId}
        redirectTo={{ to: next }}
        withTitle={false}
      />
    </EmployeeWizardStep>
  );
};

export default EmployeeBankStepPage;
