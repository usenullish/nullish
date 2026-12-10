import { Navigate } from "react-router";
import type { Api } from "@usenullish/nullish-schema/server";
import { NewWage } from "~/components/payroll/employees/wages/new-wage";
import type { WageTypeSummary } from "~/components/payroll/employees/wages/wage-fields";
import {
  EmployeeWizardStep,
  employeesPath,
  employeeWizardPath,
} from "~/components/payroll/employees/wizard/employee-wizard-step";
import { useCanWrite } from "~/context/hooks/memberships.hooks";
import { useI18n } from "~/kit/i18n/i18n.context";
import { replacePlaceholders } from "~/kit/i18n/i18n.utils";

export const EmployeeWizardWages = ({
  organizationId,
  employee,
  employment,
  wageTypes,
}: {
  organizationId: Api["Organizations"]["Client"]["Organization"]["id"];
  employee: NonNullable<Api["Employees"]["Client"]["GetEmployeeResponse"]["employee"]>;
  employment: Api["Employments"]["Client"]["GetEmploymentsResponse"]["data"][number];
  wageTypes: WageTypeSummary[];
}) => {
  const { i18n } = useI18n();
  const canWrite = useCanWrite({ organizationId });

  if (!canWrite) {
    return <Navigate to={employeesPath({ organizationId })} replace />;
  }

  const ready = {
    to: employeeWizardPath({ organizationId, employeeId: employee.id, step: "ready" }),
  };

  return (
    <EmployeeWizardStep
      organizationId={organizationId}
      current="wages"
      done={i18n.employees.wizard_done.employment}
      next={replacePlaceholders(i18n.employees.wizard_next.wages, {
        "{name}": employee.firstName,
      })}
      skipTo={ready}
    >
      <NewWage
        employmentId={employment.id}
        startOn={employment.startOn}
        wageTypes={wageTypes}
        redirectTo={ready}
        withTitle={false}
      />
    </EmployeeWizardStep>
  );
};
