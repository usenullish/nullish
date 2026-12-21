import type { Route } from "./+types/orgs.$org-id_._wizard.payroll.employees.$id.setup.wages";
import { loadLatestEmployment } from "~/context/loaders/employment.loader.server";
import { Navigate } from "react-router";
import { isNullish } from "@usenullish/nullish-common";
import { EmployeeWizardWages } from "~/components/payroll/employees/wizard/employee-wizard-wages";
import {
  employeesPath,
  employeeWizardPath,
} from "~/components/payroll/employees/wizard/employee-wizard-step";
import { EmployeesServer } from "~/context/server/employees.server";
import { WageTypeSummariesServer } from "~/context/server/wage-type-summaries.server";
import { useOrganization } from "~/context/contexts/organization.context";
import { AccountingSettingsContext } from "~/context/contexts/accounting-settings.context";
import { AccountingSettingsServer } from "~/context/server/accounting+settings.server";

export const loader = async (args: Route.LoaderArgs) => {
  const [employee, employment, wageTypes, accountingSettings] = await Promise.all([
    EmployeesServer.create().getEmployee(args),
    loadLatestEmployment(args),
    WageTypeSummariesServer.create().listAll(args),
    AccountingSettingsServer.create().listAll(args),
  ]);

  return { employee, employment, wageTypes, accountingSettings: accountingSettings?.data[0] };
};

// /orgs/:orgId/payroll/employees/:id/setup/wages
const EmployeeWagesStepPage = ({ loaderData }: Route.ComponentProps) => {
  const organization = useOrganization();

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
    <AccountingSettingsContext.Provider value={loaderData.accountingSettings}>
      <EmployeeWizardWages
        organizationId={organization.id}
        employee={employee}
        employment={employment}
        wageTypes={loaderData.wageTypes?.data ?? []}
      />
    </AccountingSettingsContext.Provider>
  );
};

export default EmployeeWagesStepPage;
