import { Navigate } from "react-router";
import type { Api } from "@usenullish/nullish-schema/server";
import { NewEmployeeBankRelation } from "~/components/payroll/employees/bank-relations/new-employee-bank-relation";
import {
  EmployeeWizardStep,
  employeeWizardPath,
  employeesPath,
} from "~/components/payroll/employees/wizard/employee-wizard-step";
import { useCanWrite } from "~/context/hooks/memberships.hooks";
import { useI18n } from "~/kit/i18n/i18n.context";
import { replacePlaceholders } from "~/kit/i18n/i18n.utils";

export const EmployeeWizardBank = ({
  organizationId,
  employee: { id: employeeId, firstName },
}: {
  organizationId: Api["Organizations"]["Client"]["Organization"]["id"];
  employee: NonNullable<Api["Employees"]["Client"]["GetEmployeeResponse"]["employee"]>;
}) => {
  const { i18n } = useI18n();
  const canWrite = useCanWrite({ organizationId });

  if (!canWrite) {
    return <Navigate to={employeesPath({ organizationId })} replace />;
  }

  const next = employeeWizardPath({
    organizationId,
    employeeId,
    step: "employment",
  });

  return (
    <EmployeeWizardStep
      organizationId={organizationId}
      current="bank"
      done={replacePlaceholders(i18n.employees.wizard_done.employee, {
        "{name}": firstName,
      })}
      next={i18n.employees.wizard_next.bank}
      skipTo={{ to: next }}
    >
      <NewEmployeeBankRelation
        organizationId={organizationId}
        employeeId={employeeId}
        redirectTo={{ to: next }}
        withTitle={false}
      />
    </EmployeeWizardStep>
  );
};
