import { Navigate } from "react-router";
import type { Api } from "@usenullish/nullish-schema/server";
import { EmployeesLimitAlert } from "~/components/payroll/employees/new/employees-limit-alert";
import { NewEmployee } from "~/components/payroll/employees/new/new-employee";
import {
  EmployeeWizardStep,
  employeesPath,
} from "~/components/payroll/employees/wizard/employee-wizard-step";
import { useCanWrite } from "~/context/hooks/memberships.hooks";
import { useI18n } from "~/kit/i18n/i18n.context";

export const EmployeeWizardEmployee = ({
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
      alert={<EmployeesLimitAlert className="mb-2" />}
    >
      <NewEmployee organizationId={organizationId} />
    </EmployeeWizardStep>
  );
};
