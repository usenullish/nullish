import { Link } from "react-router";
import {
  Banknote,
  Briefcase,
  Check,
  ChevronRight,
  type LucideIcon,
  ShieldCheck,
  User,
  UserPlus,
} from "lucide-react";
import type { Api } from "@usenullish/nullish-schema/server";
import { useI18n } from "~/kit/i18n/i18n.context";
import { replacePlaceholders } from "~/kit/i18n/i18n.utils";
import { PayrollPath } from "~/navigation";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

interface ReadyAction {
  key: string;
  icon: LucideIcon;
  label: string;
  to: string;
}

export const EmployeeWizardReady = ({
  organizationId,
  employee,
  hasEmployment,
  hasWages,
}: {
  organizationId: Api["Organizations"]["Client"]["Organization"]["id"];
  employee: NonNullable<Api["Employees"]["Client"]["GetEmployeeResponse"]["employee"]>;
  hasEmployment: boolean;
  hasWages: boolean;
}) => {
  const { i18n } = useI18n();

  const payrollPath = PayrollPath.create({ organizationId });

  const withName = (text: string): string =>
    replacePlaceholders(text, { "{name}": employee.firstName });

  const employment: ReadyAction = {
    key: "employment",
    icon: Briefcase,
    label: i18n.employees.wizard.ready_employment_title,
    to: payrollPath.toEmployee({ employeeId: employee.id, path: "/employments/new" }),
  };

  const wages: ReadyAction = {
    key: "wages",
    icon: Banknote,
    label: i18n.employees.wizard.ready_wages_title,
    to: payrollPath.toEmployee({ employeeId: employee.id, path: "/wages/new" }),
  };

  const insurances: ReadyAction = {
    key: "insurances",
    icon: ShieldCheck,
    label: i18n.employees.wizard.ready_insurances_title,
    to: payrollPath.toEmployee({ employeeId: employee.id, path: "/insurances" }),
  };

  const todos: ReadyAction[] = !hasEmployment
    ? [employment]
    : hasWages
      ? [insurances]
      : [wages, insurances];

  const actions: ReadyAction[] = [
    ...todos,
    {
      key: "open",
      icon: User,
      label: withName(i18n.employees.wizard.open),
      to: payrollPath.toEmployee({ employeeId: employee.id }),
    },
    {
      key: "add_another",
      icon: UserPlus,
      label: i18n.employees.wizard.add_another,
      to: payrollPath.to({ path: "/employees/new" }),
    },
  ];

  return (
    <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-6 pb-24">
      <div className="flex flex-col gap-1">
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          {withName(i18n.employees.wizard.ready)}
          <Check className="size-4" />
        </h2>

        <p className="text-xs text-muted-foreground">{i18n.employees.wizard.where_next}</p>
      </div>

      <ul className="flex flex-col divide-y ring-1 ring-foreground/10">
        {actions.map(({ key, icon: Icon, label, to }) => (
          <li key={key}>
            <Link
              to={to}
              className="group flex items-center gap-3 px-4 py-3 text-xs transition-colors hover:bg-primary/5"
              {...testId(`${testIds.employees.ready}-${key}`)}
            >
              <Icon className="size-4 text-primary" />

              <span className="flex-1">{label}</span>

              <ChevronRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
};
