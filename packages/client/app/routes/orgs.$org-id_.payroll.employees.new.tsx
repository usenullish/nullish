import type { Route } from "./+types/orgs.$org-id_.payroll.employees.new";
import { Navigate } from "react-router";
import { isNullish } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { NewEmployee } from "~/components/payroll/employees/new/new-employee";
import {
  EmployeeWizardStep,
  employeesPath,
} from "~/components/payroll/employees/wizard/employee-wizard-step";
import { useOrganizations } from "~/context/contexts/organizations.context";
import { NonNullishOrganizationContext } from "~/context/contexts/organization.context";
import { useCanWrite } from "~/context/hooks/memberships.hooks";
import { UnscopedPath } from "~/navigation";
import { useI18n } from "~/kit/i18n/i18n.context";

// /orgs/:orgId/payroll/employees/new
const NewEmployeePage = ({ params }: Route.ComponentProps) => {
  const organizations = useOrganizations();
  const organization = organizations?.find(({ id }) => id === params["org-id"]);

  if (isNullish(organization)) {
    return <Navigate to={UnscopedPath.create().toOrganizations()} replace />;
  }

  return (
    <NonNullishOrganizationContext.Provider value={organization}>
      <NewEmployeeStep organizationId={organization.id} />
    </NonNullishOrganizationContext.Provider>
  );
};

const NewEmployeeStep = ({
  organizationId,
}: {
  organizationId: Api["Organizations"]["Client"]["Organization"]["id"];
}) => {
  const { i18n } = useI18n();
  const canWrite = useCanWrite({ organizationId });

  if (!canWrite) {
    return <Navigate to={employeesPath({ organizationId })} replace />;
  }

  return (
    <EmployeeWizardStep
      organizationId={organizationId}
      current="employee"
      next={i18n.employees.wizard_next.employee}
    >
      <NewEmployee organizationId={organizationId} />
    </EmployeeWizardStep>
  );
};

export default NewEmployeePage;
