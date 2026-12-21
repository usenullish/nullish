import { Link, type NavigateProps } from "react-router";
import { isNullish, nonNullish, type Option } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { WizardLayout } from "~/components/layout/wizard-layout";
import { WizardProgress } from "~/components/layout/wizard-progress";
import { Button } from "~/ui/components/button";
import { PayrollPath } from "~/navigation";
import { useI18n } from "~/kit/i18n/i18n.context";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

const EMPLOYEE_WIZARD_STEPS = ["employee", "bank", "employment", "wages"] as const;

type EmployeeWizardStepKey = (typeof EMPLOYEE_WIZARD_STEPS)[number];

type OrganizationId = Api["Organizations"]["Client"]["Organization"]["id"];

export const employeeWizardPath = ({
  organizationId,
  employeeId,
  step,
}: {
  organizationId: OrganizationId;
  employeeId: NonNullable<Api["Employees"]["Client"]["GetEmployeeResponse"]["employee"]>["id"];
  step: Exclude<EmployeeWizardStepKey, "employee"> | "ready";
}): string =>
  PayrollPath.create({ organizationId }).toEmployee({
    employeeId,
    path: `/setup/${step}`,
  });

export const employeesPath = ({ organizationId }: { organizationId: OrganizationId }): string =>
  PayrollPath.create({ organizationId }).to({ path: "/employees" });

export const EmployeeWizardStep = ({
  organizationId,
  current,
  done,
  next,
  skipTo,
  skipLabel,
  alert,
  children,
}: {
  organizationId: OrganizationId;
  current: EmployeeWizardStepKey;
  done?: Option<string>;
  next?: string;
  skipTo?: Pick<NavigateProps, "to" | "state">;
  skipLabel?: string;
  alert?: React.ReactNode;
  children: React.ReactNode;
}) => {
  const { i18n } = useI18n();

  return (
    <WizardLayout title={i18n.employees.action.create} closeTo={employeesPath({ organizationId })}>
      <WizardProgress
        current={current}
        steps={EMPLOYEE_WIZARD_STEPS.map((key) => ({ key, label: i18n.employees.wizard[key] }))}
      />

      {alert}

      {(nonNullish(done) || nonNullish(next)) && (
        <p className="text-xs text-foreground">
          {nonNullish(done) && <span className="block text-muted-foreground">{done}</span>}
          {nonNullish(next) && <span className="block">{next}</span>}
        </p>
      )}

      {children}

      {isNullish(skipTo) ? null : (
        <div className="mx-auto flex w-full max-w-2xl justify-end">
          <Button
            variant="ghost"
            nativeButton={false}
            render={<Link to={skipTo.to} state={skipTo.state} />}
            {...testId(testIds.employees.skip)}
          >
            {skipLabel ?? i18n.core.action.skip}
          </Button>
        </div>
      )}
    </WizardLayout>
  );
};
