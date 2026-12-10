import type { Route } from "./+types/orgs.$org-id_.payroll.employees.$id.setup.wages";
import { Navigate } from "react-router";
import { isNullish } from "@usenullish/nullish-common";
import { EmployeeWizardWages } from "~/components/payroll/employees/wizard/employee-wizard-wages";
import {
  employeesPath,
  employeeWizardPath,
} from "~/components/payroll/employees/wizard/employee-wizard-step";
import { EmployeesServer } from "~/context/server/employees.server";
import { EmploymentsServer } from "~/context/server/employees+employments.server";
import { WageTypeSummariesServer } from "~/context/server/wage-type-summaries.server";
import { useOrganizations } from "~/context/contexts/organizations.context";
import { NonNullishOrganizationContext } from "~/context/contexts/organization.context";
import { AccountingSettingsContext } from "~/context/contexts/accounting-settings.context";
import { AccountingSettingsServer } from "~/context/server/accounting+settings.server";
import { UnscopedPath } from "~/navigation";

export const loader = async (args: Route.LoaderArgs) => {
  const [employee, latest, wageTypes, accountingSettings] = await Promise.all([
    EmployeesServer.create().getEmployee(args),
    EmploymentsServer.create().getLatestEmployment(args),
    WageTypeSummariesServer.create().listAll(args),
    AccountingSettingsServer.create().listAll(args),
  ]);

  const [employment] = latest?.data ?? [];

  return { employee, employment, wageTypes, accountingSettings: accountingSettings?.data[0] };
};

// /orgs/:orgId/payroll/employees/:id/setup/wages
const EmployeeWagesStepPage = ({ loaderData, params }: Route.ComponentProps) => {
  const organizations = useOrganizations();
  const organization = organizations?.find(({ id }) => id === params["org-id"]);

  if (isNullish(organization)) {
    return <Navigate to={UnscopedPath.create().toOrganizations()} replace />;
  }

  const employee = loaderData.employee?.employee;

  if (isNullish(employee)) {
    return <Navigate to={employeesPath({ organizationId: organization.id })} replace />;
  }

  const { employment } = loaderData;

  if (isNullish(employment)) {
    return (
      <Navigate
        to={employeeWizardPath({
          organizationId: organization.id,
          employeeId: employee.id,
          step: "ready",
        })}
        replace
      />
    );
  }

  return (
    <NonNullishOrganizationContext.Provider value={organization}>
      <AccountingSettingsContext.Provider value={loaderData.accountingSettings}>
        <EmployeeWizardWages
          organizationId={organization.id}
          employee={employee}
          employment={employment}
          wageTypes={loaderData.wageTypes?.data ?? []}
        />
      </AccountingSettingsContext.Provider>
    </NonNullishOrganizationContext.Provider>
  );
};

export default EmployeeWagesStepPage;
