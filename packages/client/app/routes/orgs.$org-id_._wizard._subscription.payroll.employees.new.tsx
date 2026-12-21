import { EmployeeWizardEmployee } from "~/components/payroll/employees/wizard/employee-wizard-employee";
import { useOrganization } from "~/context/contexts/organization.context";

// /orgs/:orgId/payroll/employees/new
const NewEmployeePage = () => {
  const organization = useOrganization();

  return <EmployeeWizardEmployee organizationId={organization.id} />;
};

export default NewEmployeePage;
