import type { Route } from "./+types/orgs.$org-id_._wizard.payroll.employees.new";
import { Navigate } from "react-router";
import { isNullish } from "@usenullish/nullish-common";
import { EmployeeWizardEmployee } from "~/components/payroll/employees/wizard/employee-wizard-employee";
import { useOrganizations } from "~/context/contexts/organizations.context";
import { NonNullishOrganizationContext } from "~/context/contexts/organization.context";
import { UnscopedPath } from "~/navigation";

// /orgs/:orgId/payroll/employees/new
const NewEmployeePage = ({ params }: Route.ComponentProps) => {
  const organizations = useOrganizations();
  const organization = organizations?.find(({ id }) => id === params["org-id"]);

  if (isNullish(organization)) {
    return <Navigate to={UnscopedPath.create().toOrganizations()} replace />;
  }

  return (
    <NonNullishOrganizationContext.Provider value={organization}>
      <EmployeeWizardEmployee organizationId={organization.id} />
    </NonNullishOrganizationContext.Provider>
  );
};

export default NewEmployeePage;
