import type { Route } from "./+types/orgs.$org-id_.payroll.employees.$id.setup.ready";
import { Link, Navigate } from "react-router";
import { Check } from "lucide-react";
import { isNullish } from "@usenullish/nullish-common";
import { WizardLayout } from "~/components/layout/wizard-layout";
import { employeesPath } from "~/components/payroll/employees/wizard/employee-wizard-step";
import { EmployeesServer } from "~/context/server/employees.server";
import { useOrganizations } from "~/context/contexts/organizations.context";
import { Button } from "~/ui/components/button";
import { useI18n } from "~/kit/i18n/i18n.context";
import { replacePlaceholders } from "~/kit/i18n/i18n.utils";
import { PayrollPath, UnscopedPath } from "~/navigation";

export const loader = async (args: Route.LoaderArgs) => {
  return await EmployeesServer.create().getEmployee(args);
};

// /orgs/:orgId/payroll/employees/:id/setup/ready
const EmployeeReadyPage = ({ loaderData, params }: Route.ComponentProps) => {
  const { i18n } = useI18n();
  const organizations = useOrganizations();
  const organization = organizations?.find(({ id }) => id === params["org-id"]);

  if (isNullish(organization)) {
    return <Navigate to={UnscopedPath.create().toOrganizations()} replace />;
  }

  const employee = loaderData?.employee;

  if (isNullish(employee)) {
    return <Navigate to={employeesPath({ organizationId: organization.id })} replace />;
  }

  const payrollPath = PayrollPath.create({ organizationId: organization.id });

  return (
    <WizardLayout
      title={i18n.employees.action.create}
      closeTo={employeesPath({ organizationId: organization.id })}
    >
      <div className="flex flex-1 flex-col items-center justify-center gap-6 pb-24 text-center">
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          {replacePlaceholders(i18n.employees.wizard.ready, { "{name}": employee.firstName })}
          <Check className="size-4" />
        </h2>

        <div className="flex flex-wrap justify-center gap-2">
          <Button
            nativeButton={false}
            render={<Link to={payrollPath.to({ path: `/employees/${employee.id}` })} />}
          >
            {i18n.core.action.details}
          </Button>

          <Button
            variant="outline"
            nativeButton={false}
            render={<Link to={payrollPath.to({ path: "/employees/new" })} />}
          >
            {i18n.employees.wizard.add_another}
          </Button>
        </div>
      </div>
    </WizardLayout>
  );
};

export default EmployeeReadyPage;
