import { Link } from "react-router";
import { Check } from "lucide-react";
import type { Api } from "@usenullish/nullish-schema/server";
import { Button } from "~/ui/components/button";
import { useI18n } from "~/kit/i18n/i18n.context";
import { replacePlaceholders } from "~/kit/i18n/i18n.utils";
import { PayrollPath } from "~/navigation";

export const EmployeeWizardReady = ({
  organizationId,
  employee,
}: {
  organizationId: Api["Organizations"]["Client"]["Organization"]["id"];
  employee: NonNullable<Api["Employees"]["Client"]["GetEmployeeResponse"]["employee"]>;
}) => {
  const { i18n } = useI18n();

  const payrollPath = PayrollPath.create({ organizationId });

  return (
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
          {i18n.employees.wizard.finish}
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
  );
};
