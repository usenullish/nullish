import { Navigate } from "react-router";
import type { Api } from "@usenullish/nullish-schema/server";
import { NewEmployment } from "~/components/payroll/employees/employments/new-employment";
import {
  EmployeeWizardStep,
  employeesPath,
  employeeWizardPath,
} from "~/components/payroll/employees/wizard/employee-wizard-step";
import { useCanWrite } from "~/context/hooks/memberships.hooks";
import { useI18n } from "~/kit/i18n/i18n.context";

export const EmployeeWizardEmployment = ({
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

  const next = {
    to: employeeWizardPath({ organizationId, employeeId: employee.id, step: "wages" }),
  };

  return (
    <EmployeeWizardStep
      organizationId={organizationId}
      current="employment"
      done={bankAdded ? i18n.employees.wizard_done.bank : undefined}
      next={i18n.employees.wizard_next.employment}
      skipTo={ready}
      skipLabel={i18n.employees.action.finish_later}
    >
      <NewEmployment
        organizationId={organizationId}
        employeeId={employee.id}
        workingSchedules={workingSchedules}
        redirectTo={next}
        withTitle={false}
        advanced={false}
      />
    </EmployeeWizardStep>
  );
};
