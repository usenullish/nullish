import type { Route } from "./+types/orgs.$org-id_._wizard.payroll.employees.$id.setup.ready";
import { loadEmploymentWages } from "~/context/loaders/employment.loader.server";
import { Navigate } from "react-router";
import { isNullish, nonNullish } from "@usenullish/nullish-common";
import { EmployeeWizardReady } from "~/components/payroll/employees/wizard/employee-wizard-ready";
import { employeesPath } from "~/components/payroll/employees/wizard/employee-wizard-step";
import { EmployeesServer } from "~/context/server/employees.server";
import { WizardLayout } from "~/components/layout/wizard-layout";
import { useI18n } from "~/kit/i18n/i18n.context";
import { useOrganizations } from "~/context/contexts/organizations.context";
import { UnscopedPath } from "~/navigation";

export const loader = async (args: Route.LoaderArgs) => {
  const [employee, { employment, wages }] = await Promise.all([
    EmployeesServer.create().getEmployee(args),
    loadEmploymentWages(args),
  ]);

  return { employee, employment, wages };
};

// /orgs/:orgId/payroll/employees/:id/setup/ready
const EmployeeReadyPage = ({ loaderData, params }: Route.ComponentProps) => {
  const { i18n } = useI18n();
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
    <WizardLayout
      title={i18n.employees.action.create}
      closeTo={employeesPath({ organizationId: organization.id })}
    >
      <EmployeeWizardReady
        organizationId={organization.id}
        employee={employee}
        hasEmployment={nonNullish(loaderData.employment)}
        hasWages={(loaderData.wages?.data.length ?? 0) > 0}
      />
    </WizardLayout>
  );
};

export default EmployeeReadyPage;
